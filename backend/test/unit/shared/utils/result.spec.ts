import { AppErrors } from '@/shared/errors/app-errors';
import {
  andThen,
  andThenAsync,
  err,
  map,
  mapErr,
  match,
  ok,
  validateAll,
} from '@/shared/utils/result';

describe('Result', () => {
  it('map transforms the value and leaves errors alone', () => {
    expect(map(ok(2), (n) => n * 2)).toEqual(ok(4));
    expect(map(err('boom'), (n: number) => n * 2)).toEqual(err('boom'));
  });

  it('mapErr transforms the error and leaves values alone', () => {
    expect(mapErr(err('boom'), (e) => e.length)).toEqual(err(4));
    expect(mapErr(ok(1), (e: string) => e.length)).toEqual(ok(1));
  });

  it('andThen short-circuits on the first error', () => {
    const f = jest.fn((n: number) => ok(n + 1));
    expect(andThen(err('stop'), f)).toEqual(err('stop'));
    expect(f).not.toHaveBeenCalled();
    expect(andThen(ok(1), f)).toEqual(ok(2));
  });

  it('andThenAsync chains async steps', async () => {
    const f = jest.fn((n: number) => Promise.resolve(ok(n + 1)));
    expect(await andThenAsync(Promise.resolve(ok(1)), f)).toEqual(ok(2));
    expect(await andThenAsync(ok(5), f)).toEqual(ok(6));
    f.mockClear();
    expect(await andThenAsync(Promise.resolve(err('stop')), f)).toEqual(err('stop'));
    expect(f).not.toHaveBeenCalled();
  });

  it('match runs the branch that applies', () => {
    const on = { ok: (n: number) => `ok ${n}`, err: (e: string) => `err ${e}` };
    expect(match(ok(1), on)).toBe('ok 1');
    expect(match(err('x'), on)).toBe('err x');
  });

  it('validateAll collects every failing field', () => {
    const result = validateAll({ email: err('Correo inválido'), qty: ok(2) });
    expect(result).toEqual(err(AppErrors.validation({ email: 'Correo inválido' })));
  });

  it('validateAll reports all failures together', () => {
    const result = validateAll({ email: err('Correo inválido'), qty: err('Cantidad inválida') });
    expect(result).toEqual(
      err(AppErrors.validation({ email: 'Correo inválido', qty: 'Cantidad inválida' })),
    );
  });

  it('validateAll returns typed values when all pass', () => {
    const result = validateAll({ email: ok('a@b.co'), qty: ok(2) });
    expect(result).toEqual(ok({ email: 'a@b.co', qty: 2 }));
    if (result.ok) {
      const qty: number = result.value.qty;
      const email: string = result.value.email;
      expect([qty, email]).toEqual([2, 'a@b.co']);
    }
  });
});
