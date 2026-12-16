import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { CatalogModule } from '@/modules/catalog/catalog.module';
import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { CreateTransactionPort } from '@/modules/checkout/application/ports/in/create-transaction.port';
import { FinalizeTransactionPort } from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { GetDeliveryOptionsPort } from '@/modules/checkout/application/ports/in/get-delivery-options.port';
import { HandlePaymentEventPort } from '@/modules/checkout/application/ports/in/handle-payment-event.port';
import { QuoteTransactionPort } from '@/modules/checkout/application/ports/in/quote-transaction.port';
import { ReconcilePendingPort } from '@/modules/checkout/application/ports/in/reconcile-pending.port';
import { RefreshTransactionPort } from '@/modules/checkout/application/ports/in/refresh-transaction.port';
import { OrderAccess } from '@/modules/checkout/application/ports/out/order-access.port';
import { TransactionReader } from '@/modules/checkout/application/ports/out/readers/transaction.reader.port';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { CreateTransactionUseCase } from '@/modules/checkout/application/use-cases/create-transaction.use-case';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/use-cases/finalize-transaction.use-case';
import { GetDeliveryOptionsUseCase } from '@/modules/checkout/application/use-cases/get-delivery-options.use-case';
import { HandlePaymentEventUseCase } from '@/modules/checkout/application/use-cases/handle-payment-event.use-case';
import { QuoteTransactionUseCase } from '@/modules/checkout/application/use-cases/quote-transaction.use-case';
import { ReconcilePendingUseCase } from '@/modules/checkout/application/use-cases/reconcile-pending.use-case';
import { RefreshTransactionUseCase } from '@/modules/checkout/application/use-cases/refresh-transaction.use-case';
import { HmacOrderAccess } from '@/modules/checkout/infrastructure/access/hmac-order-access';
import { AssignedCopyEntity } from '@/modules/checkout/infrastructure/entities/assigned-copy.entity';
import { CustomerEntity } from '@/modules/checkout/infrastructure/entities/customer.entity';
import { DeliveryEntity } from '@/modules/checkout/infrastructure/entities/delivery.entity';
import { TransactionEntity } from '@/modules/checkout/infrastructure/entities/transaction.entity';
import { TransactionItemEntity } from '@/modules/checkout/infrastructure/entities/transaction-item.entity';
import { ReconciliationJob } from '@/modules/checkout/infrastructure/jobs/reconciliation.job';
import { TypeOrmTransactionReader } from '@/modules/checkout/infrastructure/readers/typeorm/typeorm-transaction.reader';
import { TypeOrmUnitOfWork } from '@/modules/checkout/infrastructure/unit-of-work/typeorm/typeorm.unit-of-work';
import { DeliveryController } from '@/modules/checkout/presentation/controllers/delivery.controller';
import { TransactionsController } from '@/modules/checkout/presentation/controllers/transactions.controller';
import { WebhooksController } from '@/modules/checkout/presentation/controllers/webhooks.controller';
import { QuoteMapper } from '@/modules/checkout/presentation/mappers/quote.mapper';
import { TransactionMapper } from '@/modules/checkout/presentation/mappers/transaction.mapper';
import { PaymentsModule } from '@/modules/payments/payments.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CustomerEntity,
      TransactionEntity,
      TransactionItemEntity,
      DeliveryEntity,
      AssignedCopyEntity,
      ProductEntity,
    ]),
    CatalogModule,
    PaymentsModule,
  ],
  controllers: [DeliveryController, TransactionsController, WebhooksController],
  providers: [
    {
      provide: TransactionReader,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) => new TypeOrmTransactionReader(dataSource.manager),
    },
    { provide: UnitOfWork, useClass: TypeOrmUnitOfWork },
    {
      provide: OrderAccess,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new HmacOrderAccess(config.orderTokenSecret),
    },
    { provide: GetDeliveryOptionsPort, useClass: GetDeliveryOptionsUseCase },
    { provide: FinalizeTransactionPort, useClass: FinalizeTransactionUseCase },
    { provide: QuoteTransactionPort, useClass: QuoteTransactionUseCase },
    { provide: CreateTransactionPort, useClass: CreateTransactionUseCase },
    { provide: RefreshTransactionPort, useClass: RefreshTransactionUseCase },
    { provide: ReconcilePendingPort, useClass: ReconcilePendingUseCase },
    { provide: HandlePaymentEventPort, useClass: HandlePaymentEventUseCase },
    TransactionMapper,
    QuoteMapper,
    ReconciliationJob,
  ],
})
export class CheckoutModule {}
