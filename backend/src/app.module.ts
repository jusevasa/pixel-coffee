import { resolve } from 'node:path';
import { DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppConfig } from '@/config/app-config';
import { DatabaseModule } from '@/database/database.module';
import { HealthModule } from '@/health/health.module';
import { CatalogModule } from '@/modules/catalog/catalog.module';
import { CheckoutModule } from '@/modules/checkout/checkout.module';
import { PaymentsModule } from '@/modules/payments/payments.module';
import { SharedModule } from '@/shared/shared.module';

const GLOBAL_LIMIT_PER_MINUTE = 120;
const MINUTE_IN_MS = 60_000;
const PRODUCT_IMAGES_ROOT = resolve(__dirname, '..', '..', 'media', 'products');
const PRODUCT_IMAGES_ROUTE = '/media/products';

function mediaModules(config: AppConfig): DynamicModule[] {
  if (!config.serveMedia) return [];
  return [
    ServeStaticModule.forRoot({
      rootPath: PRODUCT_IMAGES_ROOT,
      serveRoot: PRODUCT_IMAGES_ROUTE,
      exclude: [`${PRODUCT_IMAGES_ROUTE}{*path}`],
      serveStaticOptions: { index: false, redirect: false },
    }),
  ];
}

@Module({})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [
        SharedModule.register(config),
        ThrottlerModule.forRoot([{ ttl: MINUTE_IN_MS, limit: GLOBAL_LIMIT_PER_MINUTE }]),
        ScheduleModule.forRoot(),
        DatabaseModule,
        HealthModule,
        CatalogModule,
        CheckoutModule,
        PaymentsModule,
        ...mediaModules(config),
      ],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    };
  }
}
