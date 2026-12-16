import { HmacOrderAccess } from '@/modules/checkout/infrastructure/access/hmac-order-access';

const ID = '5d0c7b1e-3c1f-4a55-8a4e-9f0f6f7a2b10';
const OTHER_ID = '00000000-0000-4000-8000-000000000001';

describe('HmacOrderAccess', () => {
  const access = new HmacOrderAccess('order-token-secret-for-unit-tests-0001');

  it('issues the same url-safe token for the same transaction', () => {
    expect(access.issue(ID)).toBe(access.issue(ID));
    expect(access.issue(ID)).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('grants only the token issued for that transaction', () => {
    expect(access.grants(ID, access.issue(ID))).toBe(true);
    expect(access.grants(ID, access.issue(OTHER_ID))).toBe(false);
    expect(access.grants(ID, 'corto')).toBe(false);
    expect(access.grants(ID, null)).toBe(false);
  });

  it('a different secret issues a different token', () => {
    const other = new HmacOrderAccess('another-order-token-secret-000000002');
    expect(other.issue(ID)).not.toBe(access.issue(ID));
    expect(other.grants(ID, access.issue(ID))).toBe(false);
  });
});
