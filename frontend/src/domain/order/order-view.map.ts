import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import type { OrderViewKind } from '@/domain/order/order-view.types';
import { t } from '@/i18n';
import { translated } from '@/i18n/translated';
import type { TransactionStatus } from '@/services/types/transaction-status.types';

export const STATUS_VIEW: Readonly<Record<TransactionStatus, OrderViewKind>> = {
  APPROVED: 'approved',
  DECLINED: 'declined',
  VOIDED: 'declined',
  ERROR: 'error',
  EXPIRED: 'expired',
  PENDING: 'pending',
};

interface OrderViewButtons {
  readonly back?: string;
  readonly retry?: string;
  readonly recheck?: string;
}

interface OrderViewCopy {
  readonly title: string;
  readonly message: string | null;
  readonly buttons: OrderViewButtons;
}

const BACK = 'order.back';
const RETRY = 'order.retry';
const RECHECK = 'order.recheck';

function view(
  titleKey: string,
  messageKey: string | null,
  buttons: Readonly<Record<string, string>> = {},
): OrderViewCopy {
  return {
    get title() {
      return t(titleKey);
    },
    get message() {
      return messageKey === null ? null : t(messageKey);
    },
    buttons: translated(buttons),
  };
}

export const ORDER_VIEW_COPY: Readonly<Record<OrderViewKind, OrderViewCopy>> = {
  loading: view('order.loading.title', null),
  notFound: view('order.notFound.title', 'order.notFound.message', { back: BACK }),
  network: {
    get title() {
      return FAILURE_COPY.loadOrder.fallback;
    },
    message: null,
    buttons: translated({ recheck: RECHECK }),
  },
  pending: view('order.pending.title', 'order.pending.message'),
  timeout: view('order.timeout.title', 'order.timeout.message', { recheck: RECHECK }),
  approved: view('order.approved.title', 'order.approved.message', { back: BACK }),
  declined: view('order.declined.title', 'order.declined.message', { retry: RETRY, back: BACK }),
  error: view('order.error.title', 'order.error.message', { retry: RETRY, back: BACK }),
  expired: view('order.expired.title', 'order.expired.message', { back: BACK }),
};

export const MANY_COPIES_MESSAGE: Readonly<Partial<Record<OrderViewKind, string>>> = translated({
  approved: 'order.approved.many',
  declined: 'order.declined.many',
  expired: 'order.expired.many',
});

export const REVIEW_MESSAGE = translated({ one: 'order.review.one', many: 'order.review.many' });

export const WORKS_LABEL = translated({ one: 'order.works.one', many: 'order.works.many' });

export const DECLINED_REASON = translated({
  DECLINED: 'order.declinedReason.DECLINED',
  VOIDED: 'order.declinedReason.VOIDED',
});

export const STATUS_LABEL = translated({
  DECLINED: 'order.statusLabel.DECLINED',
  VOIDED: 'order.statusLabel.VOIDED',
});
