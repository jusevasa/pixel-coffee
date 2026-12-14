import { randomUUID } from 'node:crypto';

export interface IdGenerator {
  uuid(): string;
}

export const ID_GENERATOR = Symbol('ID_GENERATOR');

export const cryptoIdGenerator: IdGenerator = { uuid: () => randomUUID() };
