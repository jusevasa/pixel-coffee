import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { PaymentGatewayRegistry } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err } from '@/shared/utils/result';

export function lookupGatewayTransaction(
  registry: PaymentGatewayRegistry,
  transaction: Pick<TransactionRecord, 'reference' | 'gatewayTransactionId' | 'paymentProvider'>,
): Promise<Result<GatewayTransaction | null, AppError>> {
  const gateway = registry.get(transaction.paymentProvider);
  if (!gateway) return Promise.resolve(err(AppErrors.gatewayUnavailable()));
  return transaction.gatewayTransactionId
    ? gateway.findById(transaction.gatewayTransactionId)
    : gateway.findByReference(transaction.reference);
}
