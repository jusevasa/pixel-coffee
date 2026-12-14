import { AppErrors } from '@/shared/app-error';
import { AppErrorException, unwrapResult } from '@/shared/http/result-to-http';
import { err, ok } from '@/shared/result';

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
