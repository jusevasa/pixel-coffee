import { normalizePhone } from '@/domain/delivery/phone';
import type { AcceptanceTokens } from '@/services/types/acceptance-tokens';
import type { CreateTransactionInput } from '@/services/types/create-transaction-input';
import type { OrderItemInput } from '@/services/types/order-item';
import type { RootState } from '@/store/types/root-state';

export function buildTransactionInput(
  root: RootState,
  items: readonly OrderItemInput[],
  tokens: AcceptanceTokens,
): CreateTransactionInput {
  const { checkout, payment } = root;
  const { delivery, cardMeta } = checkout;
  const detail = delivery.addressDetail.trim();
  return {
    items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    customer: {
      email: delivery.email.trim().toLowerCase(),
      fullName: delivery.fullName.trim(),
      phone: normalizePhone(delivery.phone),
    },
    delivery: {
      cityCode: delivery.cityCode,
      addressLine: delivery.addressLine.trim(),
      ...(detail ? { addressDetail: detail } : {}),
    },
    payment: {
      cardToken: payment.cardToken ?? '',
      installments: cardMeta?.installments ?? 1,
      brand: cardMeta?.brand ?? 'VISA',
      last4: cardMeta?.last4 ?? '',
      acceptanceToken: tokens.acceptanceToken,
      personalAuthToken: tokens.personalAuthToken,
    },
  };
}
