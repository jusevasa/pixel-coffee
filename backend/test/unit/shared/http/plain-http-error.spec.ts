import { plainHttpError } from '@/shared/http/plain-http-error';

describe('plainHttpError', () => {
  it('builds an http error without fields', () => {
    expect(plainHttpError(403, 'FORBIDDEN', 'Acceso denegado')).toEqual({
      status: 403,
      body: { error: { code: 'FORBIDDEN', message: 'Acceso denegado' } },
    });
  });
});
