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

export const ORDER_VIEW_COPY: Readonly<
  Record<OrderViewKind, { title: string; message: string | null }>
> = {
  loading: { title: 'Cargando pedido…', message: null },
  notFound: {
    title: 'No encontramos ese pedido',
    message: 'Revisa el enlace o vuelve a la tienda.',
  },
  network: { title: FAILURE_COPY.loadOrder.fallback, message: null },
  pending: {
    title: 'Procesando tu pago',
    message:
      'Estamos confirmando con tu banco. Puede tardar unos segundos. Si cierras o recargas, retomamos donde ibas.',
  },
  timeout: {
    title: 'Seguimos confirmando',
    message: 'Todavía no tenemos la respuesta de tu banco.',
  },
  approved: {
    title: '¡Pago aprobado!',
    message: 'Tu lámina ya tiene dueño. Guarda tu número de pedido.',
  },
  declined: {
    title: 'Pago rechazado',
    message: 'No se hizo ningún cobro y la obra sigue disponible para ti.',
  },
  error: { title: 'No pudimos completar el pago', message: 'No se hizo ningún cobro.' },
  expired: {
    title: 'La reserva venció',
    message: 'Pasaron 15 minutos sin confirmar el pago y la copia volvió a la tienda.',
  },
};

export const DECLINED_REASON: Readonly<Record<'DECLINED' | 'VOIDED', string>> = {
  DECLINED: 'Tu banco no aprobó la transacción',
  VOIDED: 'La transacción fue anulada',
};
