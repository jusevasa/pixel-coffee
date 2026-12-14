import { INestApplication } from '@nestjs/common';
import { AppOverrides, createApp } from '../../src/bootstrap';

export function createTestApp(overrides: AppOverrides = {}): Promise<INestApplication> {
  return createApp(overrides);
}
