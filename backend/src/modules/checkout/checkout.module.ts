import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CatalogModule } from '@/modules/catalog/catalog.module';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { CreateTransactionUseCase } from '@/modules/checkout/application/create-transaction.use-case';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/finalize-transaction.use-case';
import { GetDeliveryOptionsUseCase } from '@/modules/checkout/application/get-delivery-options.use-case';
import { GetTransactionUseCase } from '@/modules/checkout/application/get-transaction.use-case';
import { HandlePaymentEventUseCase } from '@/modules/checkout/application/handle-payment-event.use-case';
import { CUSTOMER_REPOSITORY } from '@/modules/checkout/application/ports/out/customer.repository.port';
import { DELIVERY_REPOSITORY } from '@/modules/checkout/application/ports/out/delivery.repository.port';
import { INVENTORY_REPOSITORY } from '@/modules/checkout/application/ports/out/inventory.repository.port';
import { TRANSACTION_REPOSITORY } from '@/modules/checkout/application/ports/out/transaction.repository.port';
import { UNIT_OF_WORK } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { QuoteTransactionUseCase } from '@/modules/checkout/application/quote-transaction.use-case';
import { ReconcilePendingUseCase } from '@/modules/checkout/application/reconcile-pending.use-case';
import { AssignedCopyOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/assigned-copy.orm-entity';
import { CustomerOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/customer.orm-entity';
import { DeliveryOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/delivery.orm-entity';
import { TransactionOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/transaction.orm-entity';
import { TypeOrmCustomerRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-customer.repository';
import { TypeOrmDeliveryRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-delivery.repository';
import { TypeOrmInventoryRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-inventory.repository';
import { TypeOrmTransactionRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-transaction.repository';
import { TypeOrmUnitOfWork } from '@/modules/checkout/infrastructure/persistence/typeorm-unit-of-work';
import { ReconciliationJob } from '@/modules/checkout/infrastructure/reconciliation.job';
import { DeliveryController } from '@/modules/checkout/interface/delivery.controller';
import { TransactionsController } from '@/modules/checkout/interface/transactions.controller';
import { WebhooksController } from '@/modules/checkout/interface/webhooks.controller';
import { PaymentsModule } from '@/modules/payments/payments.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CustomerOrmEntity,
      TransactionOrmEntity,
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
      provide: TRANSACTION_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) => new TypeOrmTransactionRepository(dataSource.manager),
    },
    {
      provide: CUSTOMER_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) => new TypeOrmCustomerRepository(dataSource.manager),
    },
    {
      provide: DELIVERY_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) => new TypeOrmDeliveryRepository(dataSource.manager),
    },
    {
      provide: INVENTORY_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) => new TypeOrmInventoryRepository(dataSource.manager),
    },
    { provide: UNIT_OF_WORK, useClass: TypeOrmUnitOfWork },
    GetDeliveryOptionsUseCase,
    FinalizeTransactionUseCase,
    QuoteTransactionUseCase,
    CreateTransactionUseCase,
    GetTransactionUseCase,
    ReconcilePendingUseCase,
    HandlePaymentEventUseCase,
    ReconciliationJob,
  ],
})
export class CheckoutModule {}
