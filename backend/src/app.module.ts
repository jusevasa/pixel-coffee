import { DynamicModule, Module } from '@nestjs/common';
import { AppConfig } from './config/env';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { SharedModule } from './shared/shared.module';

@Module({})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      imports: [SharedModule.register(config), DatabaseModule, HealthModule],
    };
  }
}
