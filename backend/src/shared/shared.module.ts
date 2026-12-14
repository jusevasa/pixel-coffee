import { DynamicModule, Global, Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '../config/env';
import { CLOCK, systemClock } from './clock';
import { cryptoIdGenerator, ID_GENERATOR } from './id-generator';

export interface ProviderOverride {
  provide: symbol | string | (abstract new (...args: any[]) => unknown);
  useValue: unknown;
}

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
