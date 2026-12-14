import { HTTP_STATUS_TRANSLATIONS } from '@/shared/http/http-status-translations.map';

describe('HTTP_STATUS_TRANSLATIONS', () => {
  it.each([
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [413, 'PAYLOAD_TOO_LARGE'],
    [429, 'RATE_LIMITED'],
  ])('translates %i to %s', (status, code) => {
    expect(HTTP_STATUS_TRANSLATIONS[status]?.({})?.body.error.code).toBe(code);
  });

  it('translates 400 into VALIDATION_ERROR with the fields of the response', () => {
    const translated = HTTP_STATUS_TRANSLATIONS[400]?.({ fields: { email: 'inválido' } });
    expect(translated).toEqual({
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_ERROR',
          message: expect.any(String),
          fields: { email: 'inválido' },
        },
      },
    });
  });

  it('has no entry for 500', () => {
    expect(HTTP_STATUS_TRANSLATIONS[500]).toBeUndefined();
  });
});
