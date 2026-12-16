import { AppErrors } from '@/shared/errors/app-errors';
import { AppErrorException } from '@/shared/http/app-error.exception';
import { unwrapResult } from '@/shared/http/unwrap-result';
import { err, ok } from '@/shared/utils/result';

describe('unwrapResult', () => {
  it('returns the value of an ok result', () => {
    expect(unwrapResult(ok(5))).toBe(5);
  });

  it('throws an AppErrorException carrying the error of a failed result', () => {
    const error = AppErrors.notFound('Product');
    try {
      unwrapResult(err(error));
      fail('expected throw');
    } catch (e) {
      expect(e).toBeInstanceOf(AppErrorException);
      expect((e as AppErrorException).error).toBe(error);
    }
  });
});
