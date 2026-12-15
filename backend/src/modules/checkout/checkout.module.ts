import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CatalogModule } from '@/modules/catalog/catalog.module';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { CREATE_TRANSACTION_PORT } from '@/modules/checkout/application/ports/in/create-transaction.port';
import { FINALIZE_TRANSACTION_PORT } from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { GET_DELIVERY_OPTIONS_PORT } from '@/modules/checkout/application/ports/in/get-delivery-options.port';
import { GET_TRANSACTION_PORT } from '@/modules/checkout/application/ports/in/get-transaction.port';
import { HANDLE_PAYMENT_EVENT_PORT } from '@/modules/checkout/application/ports/in/handle-payment-event.port';
import { QUOTE_TRANSACTION_PORT } from '@/modules/checkout/application/ports/in/quote-transaction.port';
import { RECONCILE_PENDING_PORT } from '@/modules/checkout/application/ports/in/reconcile-pending.port';
import { TRANSACTION_READER } from '@/modules/checkout/application/ports/out/transaction-reader.port';
import { UNIT_OF_WORK } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { CreateTransactionUseCase } from '@/modules/checkout/application/use-cases/create-transaction.use-case';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/use-cases/finalize-transaction.use-case';
import { GetDeliveryOptionsUseCase } from '@/modules/checkout/application/use-cases/get-delivery-options.use-case';
import { GetTransactionUseCase } from '@/modules/checkout/application/use-cases/get-transaction.use-case';
import { HandlePaymentEventUseCase } from '@/modules/checkout/application/use-cases/handle-payment-event.use-case';
import { QuoteTransactionUseCase } from '@/modules/checkout/application/use-cases/quote-transaction.use-case';
import { ReconcilePendingUseCase } from '@/modules/checkout/application/use-cases/reconcile-pending.use-case';
import { ReconciliationJob } from '@/modules/checkout/infrastructure/jobs/reconciliation.job';
import { AssignedCopyOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/assigned-copy.orm-entity';
import { CustomerOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/customer.orm-entity';
import { DeliveryOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/delivery.orm-entity';
import { TransactionOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction.orm-entity';
import { TransactionItemOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction-item.orm-entity';
import { TypeOrmTransactionRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-transaction.repository';
import { TypeOrmUnitOfWork } from '@/modules/checkout/infrastructure/persistence/typeorm-unit-of-work';
import { DeliveryController } from '@/modules/checkout/presentation/controllers/delivery.controller';
import { TransactionsController } from '@/modules/checkout/presentation/controllers/transactions.controller';
import { WebhooksController } from '@/modules/checkout/presentation/controllers/webhooks.controller';
import { QuoteMapper } from '@/modules/checkout/presentation/mappers/quote.mapper';
import { TransactionMapper } from '@/modules/checkout/presentation/mappers/transaction.mapper';
import { PaymentsModule } from '@/modules/payments/payments.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CustomerOrmEntity,
      TransactionOrmEntity,
      TransactionItemOrmEntity,
      DeliveryOrmEntity,
      AssignedCopyOrmEntity,
      ProductOrmEntity,
    ]),
    CatalogModule,
    PaymentsModule,
  ],
  controllers: [DeliveryController, TransactionsController, WebhooksController],
  providers: [
    {
      provide: TRANSACTION_READER,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) => new TypeOrmTransactionRepository(dataSource.manager),
    },
    { provide: UNIT_OF_WORK, useClass: TypeOrmUnitOfWork },
    { provide: GET_DELIVERY_OPTIONS_PORT, useClass: GetDeliveryOptionsUseCase },
    { provide: FINALIZE_TRANSACTION_PORT, useClass: FinalizeTransactionUseCase },
    { provide: QUOTE_TRANSACTION_PORT, useClass: QuoteTransactionUseCase },
    { provide: CREATE_TRANSACTION_PORT, useClass: CreateTransactionUseCase },
    { provide: GET_TRANSACTION_PORT, useClass: GetTransactionUseCase },
    { provide: RECONCILE_PENDING_PORT, useClass: ReconcilePendingUseCase },
    { provide: HANDLE_PAYMENT_EVENT_PORT, useClass: HandlePaymentEventUseCase },
    TransactionMapper,
    QuoteMapper,
    ReconciliationJob,
  ],
})
export class CheckoutModule {}
