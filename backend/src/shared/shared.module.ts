import { DynamicModule, Global, Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { CLOCK } from '@/shared/clock.port';
import { cryptoIdGenerator } from '@/shared/crypto-id-generator';
import { ID_GENERATOR } from '@/shared/id-generator.port';
import { systemClock } from '@/shared/system-clock';

@Global()
@Module({})
export class SharedModule {
  static register(config: AppConfig): DynamicModule {
    return {
      module: SharedModule,
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: CLOCK, useValue: systemClock },
        { provide: ID_GENERATOR, useValue: cryptoIdGenerator },
      ],
      exports: [APP_CONFIG, CLOCK, ID_GENERATOR],
    };
  }
}
