import { AppErrors } from '@/shared/errors/app-errors';
import type { AppError } from '@/shared/types/app-error.types';
import type { Result } from '@/shared/types/result.types';

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export function map<T, U, E>(r: Result<T, E>, f: (v: T) => U): Result<U, E> {
  return r.ok ? ok(f(r.value)) : r;
}

export function mapErr<T, E, F>(r: Result<T, E>, f: (e: E) => F): Result<T, F> {
  return r.ok ? r : err(f(r.error));
}

export function andThen<T, U, E>(r: Result<T, E>, f: (v: T) => Result<U, E>): Result<U, E> {
  return r.ok ? f(r.value) : r;
}

export async function andThenAsync<T, U, E>(
  r: Result<T, E> | Promise<Result<T, E>>,
  f: (v: T) => Promise<Result<U, E>>,
): Promise<Result<U, E>> {
  const resolved = await r;
  return resolved.ok ? f(resolved.value) : resolved;
}

export function match<T, E, R>(r: Result<T, E>, on: { ok: (v: T) => R; err: (e: E) => R }): R {
  return r.ok ? on.ok(r.value) : on.err(r.error);
}

export function validateAll<C extends Record<string, Result<unknown, string>>>(
  checks: C,
): Result<{ [K in keyof C]: C[K] extends Result<infer V, string> ? V : never }, AppError> {
  const fields: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  for (const [key, check] of Object.entries(checks)) {
    if (check.ok) values[key] = check.value;
    else fields[key] = check.error;
  }
  if (Object.keys(fields).length > 0) return err(AppErrors.validation(fields));
  return ok(values as { [K in keyof C]: C[K] extends Result<infer V, string> ? V : never });
}
