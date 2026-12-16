import { t } from '@/i18n';

export type Translated<T> = { readonly [K in keyof T]: string };

export function translated<T extends Record<string, string>>(keys: T): Translated<T> {
  const copy = {} as Translated<T>;
  for (const [name, key] of Object.entries(keys)) {
    Object.defineProperty(copy, name, { enumerable: true, get: () => t(key) });
  }
  return copy;
}
