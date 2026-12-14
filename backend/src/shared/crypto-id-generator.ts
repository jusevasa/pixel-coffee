import { randomUUID } from 'node:crypto';
import type { IdGenerator } from '@/shared/id-generator.port';

export const cryptoIdGenerator: IdGenerator = { uuid: () => randomUUID() };
