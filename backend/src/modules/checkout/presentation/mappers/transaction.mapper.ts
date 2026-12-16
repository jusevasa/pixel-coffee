import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { maskEmail } from '@/modules/checkout/domain/services/masking';
import { TransactionResponseDto } from '@/modules/checkout/presentation/dtos/transaction.response.dto';
import { CITIES } from '@/shared/constants/cities.constants';
import { joinUrl } from '@/shared/utils/url';

@Injectable()
export class TransactionMapper {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  toResponse(details: TransactionDetails): TransactionResponseDto {
    const { transaction: t, customer, delivery } = details;
    const city = CITIES.find((c) => c.code === delivery.cityCode);
    return {
      id: t.id,
      reference: t.reference,
      status: t.status,
      needsReview: t.needsReview,
      items: details.items.map(({ item, product, assignedCopies }) => ({
        product: {
          id: product.id,
          slug: product.slug,
          name: product.name,
          imageUrl: joinUrl(this.config.mediaBaseUrl, product.imagePath),
          stock: product.stock,
          editionSize: product.editionSize,
        },
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
        subtotalInCents: item.subtotalInCents,
        assignedCopies,
      })),
      amounts: {
        subtotalInCents: t.amounts.subtotalInCents,
        baseFeeInCents: t.amounts.baseFeeInCents,
        deliveryFeeInCents: t.amounts.deliveryFeeInCents,
        totalInCents: t.amounts.totalInCents,
        currency: 'COP',
      },
      card: { brand: t.cardBrand, last4: t.cardLast4, installments: t.installments },
      customer: { maskedEmail: maskEmail(customer.email), fullName: delivery.recipientName },
      delivery: {
        cityCode: delivery.cityCode,
        cityName: city?.name ?? delivery.cityCode,
        addressLine: delivery.addressLine,
        addressDetail: delivery.addressDetail,
        status: delivery.status,
      },
      gatewayTransactionId: t.gatewayTransactionId,
      reservationExpiresAt: t.reservationExpiresAt.toISOString(),
      createdAt: t.createdAt.toISOString(),
      finalizedAt: t.finalizedAt ? t.finalizedAt.toISOString() : null,
    };
  }
}
