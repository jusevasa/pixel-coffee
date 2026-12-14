import { CITIES } from '@/modules/checkout/domain/cities.constants';
import { City } from '@/modules/checkout/domain/city.types';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

export function parseCity(raw: string): Result<City, string> {
  const city = CITIES.find((c) => c.code === raw);
  return city ? ok(city) : err('Ciudad no disponible');
}

export function parseAddressLine(raw: string): Result<string, string> {
  const value = raw.trim();
  if (value.length < 5 || value.length > 160) return err('Dirección inválida');
  return ok(value);
}

export function parseAddressDetail(raw: string | undefined): Result<string | null, string> {
  const value = (raw ?? '').trim();
  if (value.length === 0) return ok(null);
  if (value.length > 120) return err('Detalle de dirección inválido');
  return ok(value);
}
