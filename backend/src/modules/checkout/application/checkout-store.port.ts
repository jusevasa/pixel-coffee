import { ProductRecord } from '@/modules/catalog/domain/product';
import { OrderAmounts } from '@/modules/checkout/domain/pricing';
import { DeliveryStatus, TransactionStatus } from '@/modules/checkout/domain/transaction-status';
import { CardBrand, CityCode } from '@/modules/checkout/domain/values';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';

export interface CustomerInput {
  email: string;
  fullName: string;
  phone: string;
}

export interface CustomerRecord {
  id: string;
  email: string;
  fullName: string;
  phone: string;
}

export interface NewTransaction {
  id: string;
  reference: string;
  idempotencyKey: string;
  requestFingerprint: string;
  customerId: string;
  productId: string;
  quantity: number;
  amounts: OrderAmounts;
  cardBrand: CardBrand;
  cardLast4: string;
  installments: number;
  reservationExpiresAt: Date;
  createdAt: Date;
}

export interface TransactionRecord extends Omit<NewTransaction, 'createdAt'> {
  status: TransactionStatus;
  statusMessage: string | null;
  wompiTransactionId: string | null;
  needsReview: boolean;
  createdAt: Date;
  updatedAt: Date;
  finalizedAt: Date | null;
}

export interface NewDelivery {
  id: string;
  transactionId: string;
  recipientName: string;
  phone: string;
  cityCode: CityCode;
  addressLine: string;
  addressDetail: string | null;
  feeInCents: number;
}

export interface DeliveryRecord extends NewDelivery {
  status: DeliveryStatus;
  cancelReason: string | null;
}

export interface TransactionPatch {
  status?: TransactionStatus;
  statusMessage?: string | null;
  wompiTransactionId?: string;
  needsReview?: boolean;
  finalizedAt?: Date | null;
}

export interface TransactionDetails {
  transaction: TransactionRecord;
  product: ProductRecord;
  customer: CustomerRecord;
  delivery: DeliveryRecord;
  assignedCopies: number[];
}

export interface CheckoutTx {
  lockTransaction(id: string): Promise<TransactionRecord | null>;
  nextReferenceNumber(): Promise<number>;
  reserveStock(productId: string, quantity: number): Promise<boolean>;
  releaseStock(productId: string, quantity: number): Promise<void>;
  lockProduct(productId: string): Promise<ProductRecord | null>;
  advanceNextCopyNumber(productId: string, quantity: number): Promise<void>;
  upsertCustomer(input: CustomerInput, now: Date): Promise<CustomerRecord>;
  insertTransaction(t: NewTransaction): Promise<void>;
  insertDelivery(d: NewDelivery, now: Date): Promise<void>;
  updateTransaction(
    id: string,
    from: readonly TransactionStatus[],
    patch: TransactionPatch,
    now: Date,
  ): Promise<TransactionRecord | null>;
  setDeliveryStatus(
    transactionId: string,
    status: DeliveryStatus,
    now: Date,
    reason?: string | null,
  ): Promise<void>;
  insertAssignedCopies(
    transactionId: string,
    productId: string,
    copyNumbers: readonly number[],
  ): Promise<void>;
}

export interface CheckoutStore {
  inTransaction<T>(
    work: (tx: CheckoutTx) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>>;
  findDetails(transactionId: string): Promise<TransactionDetails | null>;
  findByIdempotencyKey(key: string): Promise<TransactionRecord | null>;
  findByReference(reference: string): Promise<TransactionRecord | null>;
  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]>;
}

export const CHECKOUT_STORE = Symbol('CHECKOUT_STORE');
