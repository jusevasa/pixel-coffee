import { DynamicModule, Module } from '@nestjs/common';
import { AppConfig } from './config/env';
import { SharedModule } from './shared/shared.module';

@Module({})
export class AppModule {
  static register(config: AppConfig): DynamicModule {
    return { module: AppModule, imports: [SharedModule.register(config)] };
  }
}
