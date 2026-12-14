import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogModule } from '@/modules/catalog/catalog.module';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { PaymentsModule } from '@/modules/payments/payments.module';
import { CHECKOUT_STORE } from './application/checkout-store.port';
import { CreateTransactionUseCase } from './application/create-transaction.use-case';
import { FinalizeTransactionUseCase } from './application/finalize-transaction.use-case';
import { GetDeliveryOptionsUseCase } from './application/get-delivery-options.use-case';
import { GetTransactionUseCase } from './application/get-transaction.use-case';
import { HandlePaymentEventUseCase } from './application/handle-payment-event.use-case';
import { QuoteTransactionUseCase } from './application/quote-transaction.use-case';
import { ReconcilePendingUseCase } from './application/reconcile-pending.use-case';
import {
  AssignedCopyOrmEntity,
  CustomerOrmEntity,
  DeliveryOrmEntity,
  TransactionOrmEntity,
} from './infrastructure/orm-entities';
import { ReconciliationJob } from './infrastructure/reconciliation.job';
import { TypeOrmCheckoutStore } from './infrastructure/typeorm-checkout.store';
import { DeliveryController } from './interface/delivery.controller';
import { TransactionsController } from './interface/transactions.controller';
import { WebhooksController } from './interface/webhooks.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CustomerOrmEntity,
      TransactionOrmEntity,
      DeliveryOrmEntity,
      AssignedCopyOrmEntity,
      ProductOrmEntity,
    ]),
    CatalogModule,
    PaymentsModule,
  ],
  controllers: [DeliveryController, TransactionsController, WebhooksController],
  providers: [
    { provide: CHECKOUT_STORE, useClass: TypeOrmCheckoutStore },
    GetDeliveryOptionsUseCase,
    FinalizeTransactionUseCase,
    QuoteTransactionUseCase,
    CreateTransactionUseCase,
    GetTransactionUseCase,
    ReconcilePendingUseCase,
    HandlePaymentEventUseCase,
    ReconciliationJob,
  ],
})
export class CheckoutModule {}
