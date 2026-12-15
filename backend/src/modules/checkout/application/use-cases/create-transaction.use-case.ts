import { Inject, Injectable } from '@nestjs/common';
import {
  PRODUCT_REPOSITORY,
  ProductRepository,
} from '@/modules/catalog/application/ports/out/product-repository.port';
import { CreateTransactionCommand } from '@/modules/checkout/application/ports/in/create-transaction.command';
import { CreateTransactionInput } from '@/modules/checkout/application/ports/in/create-transaction.input';
import { CreateTransactionPort } from '@/modules/checkout/application/ports/in/create-transaction.port';
import {
  FINALIZE_TRANSACTION_PORT,
  FinalizeTransactionPort,
} from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { InventoryRepository } from '@/modules/checkout/application/ports/out/inventory.repository.port';
import {
  TRANSACTION_READER,
  TransactionReader,
} from '@/modules/checkout/application/ports/out/transaction-reader.port';
import {
  UNIT_OF_WORK,
  UnitOfWork,
} from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { fingerprint } from '@/modules/checkout/application/services/request-fingerprint';
import { CardBrand } from '@/modules/checkout/domain/card-brand.types';
import { RESERVATION_MINUTES } from '@/modules/checkout/domain/checkout.constants';
import { City } from '@/modules/checkout/domain/city.types';
import { OrderAmounts } from '@/modules/checkout/domain/order-amounts.types';
import { sortByProduct, withPriceAndStock } from '@/modules/checkout/domain/order-items';
import {
  parseColombianPhone,
  parseEmail,
  parseFullName,
} from '@/modules/checkout/domain/parsers/customer.parsers';
import {
  parseAddressDetail,
  parseAddressLine,
  parseCity,
} from '@/modules/checkout/domain/parsers/delivery.parsers';
import { parseItems } from '@/modules/checkout/domain/parsers/order.parsers';
import {
  parseCardBrand,
  parseInstallments,
  parseLast4,
} from '@/modules/checkout/domain/parsers/payment.parsers';
import { priceItems } from '@/modules/checkout/domain/pricing';
import { OrderItem } from '@/modules/checkout/domain/records/order-item';
import { PricedItem } from '@/modules/checkout/domain/records/priced-item';
import { PricedOrder } from '@/modules/checkout/domain/records/priced-order';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { formatReference, referenceSuffix } from '@/modules/checkout/domain/reference';
import { findShortages } from '@/modules/checkout/domain/stock-shortages';
import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import {
  PAYMENT_GATEWAY_REGISTRY,
  PaymentGatewayRegistry,
} from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { CLOCK, Clock } from '@/shared/clock.port';
import { ID_GENERATOR, IdGenerator } from '@/shared/id-generator.port';
import { andThenAsync, err, ok, validateAll } from '@/shared/result';
import { Result } from '@/shared/result.types';

interface Valid {
  items: OrderItem[];
  email: string;
  phone: string;
  fullName: string;
  city: City;
  addressLine: string;
  addressDetail: string | null;
  installments: number;
  brand: CardBrand;
  last4: string;
}

interface Placed {
  id: string;
  reference: string;
  amounts: OrderAmounts;
}

@Injectable()
export class CreateTransactionUseCase implements CreateTransactionPort {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(PAYMENT_GATEWAY_REGISTRY) private readonly registry: PaymentGatewayRegistry,
    @Inject(TRANSACTION_READER) private readonly transactions: TransactionReader,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(FINALIZE_TRANSACTION_PORT) private readonly finalize: FinalizeTransactionPort,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  async execute(command: CreateTransactionCommand): Promise<Result<TransactionDetails, AppError>> {
    const { input, idempotencyKey } = command;
    const valid = validateAll({
      items: parseItems(input.items),
      email: parseEmail(input.customer.email),
      phone: parseColombianPhone(input.customer.phone),
      fullName: parseFullName(input.customer.fullName),
      city: parseCity(input.delivery.cityCode),
      addressLine: parseAddressLine(input.delivery.addressLine),
      addressDetail: parseAddressDetail(input.delivery.addressDetail),
      installments: parseInstallments(input.payment.installments),
      brand: parseCardBrand(input.payment.brand),
      last4: parseLast4(input.payment.last4),
    });
    return andThenAsync(this.renameFields(valid), (v) =>
      this.place(input, idempotencyKey, v, fingerprint({ ...input, items: v.items }), true),
    );
  }

  private renameFields(valid: Result<Valid, AppError>): Result<Valid, AppError> {
    if (valid.ok || valid.error.kind !== 'Validation') return valid;
    const prefixes: Record<string, string> = {
      email: 'customer.email',
      phone: 'customer.phone',
      fullName: 'customer.fullName',
      city: 'delivery.cityCode',
      addressLine: 'delivery.addressLine',
      addressDetail: 'delivery.addressDetail',
      installments: 'payment.installments',
      brand: 'payment.brand',
      last4: 'payment.last4',
    };
    const fields = Object.fromEntries(
      Object.entries(valid.error.fields).map(([key, message]) => [prefixes[key] ?? key, message]),
    );
    return err(AppErrors.validation(fields));
  }

  private async place(
    input: CreateTransactionInput,
    key: string,
    valid: Valid,
    hash: string,
    mayRetry: boolean,
  ): Promise<Result<TransactionDetails, AppError>> {
    const existing = await this.transactions.findByIdempotencyKey(key);
    if (existing) return this.replay(existing, hash);
    const items = sortByProduct(valid.items);
    const products = await this.products.findByIds(items.map((item) => item.productId));
    const priceable = withPriceAndStock(items, products);
    if (priceable.length < items.length) return err(AppErrors.notFound('Product'));
    const priced = priceItems({ items: priceable, city: valid.city });
    const gateway = this.registry.active();
    const placed = await this.reserve(key, hash, valid, priced, gateway.provider);
    if (!placed.ok) {
      const duplicate =
        placed.error.kind === 'Conflict' && placed.error.reason === 'DUPLICATE_IDEMPOTENCY_KEY';
      if (duplicate && mayRetry) return this.place(input, key, valid, hash, false);
      return placed;
    }
    return this.charge(gateway, input, valid, placed.value);
  }

  private async replay(
    existing: TransactionRecord,
    hash: string,
  ): Promise<Result<TransactionDetails, AppError>> {
    if (existing.requestFingerprint !== hash) return err(AppErrors.idempotencyConflict());
    return this.details(existing.id);
  }

  private reserve(
    key: string,
    hash: string,
    valid: Valid,
    priced: PricedOrder,
    paymentProvider: string,
  ): Promise<Result<Placed, AppError>> {
    const now = this.clock.now();
    const { amounts } = priced;
    return this.unitOfWork.run(async (repos) => {
      const reserved = await this.reserveAll(repos.inventory, priced.items);
      if (!reserved.ok) return this.unlessKeyTaken(repos.transactions, key, reserved.error);
      const customer = await repos.customers.upsert(
        { email: valid.email, fullName: valid.fullName, phone: valid.phone },
        now,
      );
      const reference = formatReference(
        await repos.transactions.nextReferenceNumber(),
        referenceSuffix(this.ids.uuid()),
      );
      const id = this.ids.uuid();
      await repos.transactions.insert({
        id,
        reference,
        idempotencyKey: key,
        requestFingerprint: hash,
        customerId: customer.id,
        items: priced.items.map((item) => ({ id: this.ids.uuid(), ...item })),
        amounts,
        cardBrand: valid.brand,
        cardLast4: valid.last4,
        installments: valid.installments,
        paymentProvider,
        reservationExpiresAt: new Date(now.getTime() + RESERVATION_MINUTES * 60_000),
        createdAt: now,
      });
      await repos.deliveries.insert(
        {
          id: this.ids.uuid(),
          transactionId: id,
          recipientName: valid.fullName,
          phone: valid.phone,
          cityCode: valid.city.code,
          addressLine: valid.addressLine,
          addressDetail: valid.addressDetail,
          feeInCents: amounts.deliveryFeeInCents,
        },
        now,
      );
      return ok({ id, reference, amounts });
    });
  }

  private async unlessKeyTaken(
    transactions: TransactionReader,
    key: string,
    error: AppError,
  ): Promise<Result<never, AppError>> {
    if (error.kind !== 'OutOfStock') return err(error);
    const existing = await transactions.findByIdempotencyKey(key);
    return err(existing ? AppErrors.conflict('DUPLICATE_IDEMPOTENCY_KEY') : error);
  }

  private async reserveAll(
    inventory: InventoryRepository,
    items: readonly PricedItem[],
  ): Promise<Result<void, AppError>> {
    const locked = await inventory.lockProducts(items.map((item) => item.productId));
    const stockById = new Map(locked.map((product) => [product.id, product.stock]));
    const shortages = findShortages(items, stockById);
    if (shortages.length > 0) return err(AppErrors.outOfStock(shortages));
    for (const item of items) {
      const reserved = await inventory.reserveStock(item.productId, item.quantity);
      if (!reserved) {
        throw new Error(`Stock reservation failed under lock for product ${item.productId}`);
      }
    }
    return ok(undefined);
  }

  private async charge(
    gateway: PaymentGateway,
    input: CreateTransactionInput,
    valid: Valid,
    placed: Placed,
  ): Promise<Result<TransactionDetails, AppError>> {
    const charged = await gateway.charge({
      reference: placed.reference,
      amountInCents: placed.amounts.totalInCents,
      customerEmail: valid.email,
      customerFullName: valid.fullName,
      customerPhone: valid.phone,
      cardToken: input.payment.cardToken,
      installments: valid.installments,
      acceptanceToken: input.payment.acceptanceToken,
      personalAuthToken: input.payment.personalAuthToken,
    });
    if (charged.ok) {
      return this.finalize.execute({
        transactionId: placed.id,
        outcome: { kind: 'gateway', result: charged.value },
      });
    }
    if (charged.error.kind === 'PaymentRejected') {
      return this.finalize.execute({ transactionId: placed.id, outcome: { kind: 'rejected' } });
    }
    return this.details(placed.id);
  }

  private async details(id: string): Promise<Result<TransactionDetails, AppError>> {
    const found = await this.transactions.findDetails(id);
    return found ? ok(found) : err(AppErrors.notFound('Transaction'));
  }
}
