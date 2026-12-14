import { AppErrors } from '../app-error';
import { err, ok } from '../result';
import { AppErrorException, unwrapResult } from './result-to-http';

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
