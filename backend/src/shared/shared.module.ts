import { DynamicModule, Global, Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { cryptoIdGenerator } from '@/shared/adapters/crypto-id-generator';
import { systemClock } from '@/shared/adapters/system-clock';
import { Clock } from '@/shared/ports/clock.port';
import { IdGenerator } from '@/shared/ports/id-generator.port';

@Global()
@Module({})
export class SharedModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: SharedModule,
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: Clock, useValue: systemClock },
        { provide: IdGenerator, useValue: cryptoIdGenerator },
      ],
      exports: [APP_CONFIG, Clock, IdGenerator],
    };
  }
}
