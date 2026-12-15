import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import type { OrderViewKind } from '@/domain/order/order-view.types';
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
  back?: string;
  retry?: string;
  recheck?: string;
}

interface OrderViewCopy {
  title: string;
  message: string | null;
  buttons: OrderViewButtons;
}

const BACK = 'Volver a la tienda';
const RETRY = 'Intentar con otra tarjeta';
const RECHECK = 'Volver a consultar';

export const ORDER_VIEW_COPY: Readonly<Record<OrderViewKind, OrderViewCopy>> = {
  loading: { title: 'Cargando pedido…', message: null, buttons: {} },
  notFound: {
    title: 'No encontramos ese pedido',
    message: 'Revisa el enlace o vuelve a la tienda.',
    buttons: { back: BACK },
  },
  network: { title: FAILURE_COPY.loadOrder.fallback, message: null, buttons: { recheck: RECHECK } },
  pending: {
    title: 'Procesando tu pago',
    message:
      'Estamos confirmando con tu banco. Puede tardar unos segundos. Si cierras o recargas, retomamos donde ibas.',
    buttons: {},
  },
  timeout: {
    title: 'Seguimos confirmando',
    message: 'Todavía no tenemos la respuesta de tu banco.',
    buttons: { recheck: RECHECK },
  },
  approved: {
    title: '¡Pago aprobado!',
    message: 'Tu lámina ya tiene dueño. Guarda tu número de pedido.',
    buttons: { back: BACK },
  },
  declined: {
    title: 'Pago rechazado',
    message: 'No se hizo ningún cobro y la obra sigue disponible para ti.',
    buttons: { retry: RETRY, back: BACK },
  },
  error: {
    title: 'No pudimos completar el pago',
    message: 'No se hizo ningún cobro.',
    buttons: { retry: RETRY, back: BACK },
  },
  expired: {
    title: 'La reserva venció',
    message: 'Pasaron 15 minutos sin confirmar el pago y la copia volvió a la tienda.',
    buttons: { back: BACK },
  },
};

export const DECLINED_REASON: Readonly<Record<'DECLINED' | 'VOIDED', string>> = {
  DECLINED: 'Tu banco no aprobó la transacción',
  VOIDED: 'La transacción fue anulada',
};

export const STATUS_LABEL: Readonly<Record<'DECLINED' | 'VOIDED', string>> = {
  DECLINED: 'Declinada',
  VOIDED: 'Anulada',
};
