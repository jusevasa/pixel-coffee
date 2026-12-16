import { CITIES } from '@/shared/constants/cities.constants';
import { City } from '@/shared/interfaces/city.interface';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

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
