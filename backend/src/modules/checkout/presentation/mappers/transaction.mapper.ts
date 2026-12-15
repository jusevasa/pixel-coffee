import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { CITIES } from '@/modules/checkout/domain/cities.constants';
import { maskEmail } from '@/modules/checkout/domain/masking';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { TransactionResponseDto } from '@/modules/checkout/presentation/dto/transaction.response.dto';
import { joinUrl } from '@/shared/url';

@Injectable()
export class TransactionMapper {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  toResponse(details: TransactionDetails): TransactionResponseDto {
    const { transaction: t, customer, delivery } = details;
    const [{ item, product, assignedCopies }] = details.items;
    const city = CITIES.find((c) => c.code === delivery.cityCode);
    return {
      id: t.id,
      reference: t.reference,
      status: t.status,
      statusMessage: t.statusMessage,
      needsReview: t.needsReview,
      product: {
        id: product.id,
        slug: product.slug,
        name: product.name,
        imageUrl: joinUrl(this.config.mediaBaseUrl, product.imagePath),
        stock: product.stock,
        editionSize: product.editionSize,
      },
      quantity: item.quantity,
      amounts: {
        unitPriceInCents: item.unitPriceInCents,
        subtotalInCents: t.amounts.subtotalInCents,
        baseFeeInCents: t.amounts.baseFeeInCents,
        deliveryFeeInCents: t.amounts.deliveryFeeInCents,
        totalInCents: t.amounts.totalInCents,
        currency: 'COP',
      },
      card: { brand: t.cardBrand, last4: t.cardLast4, installments: t.installments },
      customer: { maskedEmail: maskEmail(customer.email), fullName: customer.fullName },
      delivery: {
        cityCode: delivery.cityCode,
        cityName: city?.name ?? delivery.cityCode,
        addressLine: delivery.addressLine,
        addressDetail: delivery.addressDetail,
        status: delivery.status,
      },
      assignedCopies,
      gatewayTransactionId: t.gatewayTransactionId,
      reservationExpiresAt: t.reservationExpiresAt.toISOString(),
      createdAt: t.createdAt.toISOString(),
      finalizedAt: t.finalizedAt ? t.finalizedAt.toISOString() : null,
    };
  }
}
