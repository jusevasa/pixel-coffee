export interface ProviderOverride {
  provide: symbol | string | (abstract new (...args: any[]) => unknown);
  useValue: unknown;
}
