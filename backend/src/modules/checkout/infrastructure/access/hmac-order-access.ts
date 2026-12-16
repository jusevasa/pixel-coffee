import { createHmac, timingSafeEqual } from 'node:crypto';
import { OrderAccess } from '@/modules/checkout/application/ports/out/order-access.port';

export class HmacOrderAccess implements OrderAccess {
  constructor(private readonly secret: string) {}

  issue(transactionId: string): string {
    return createHmac('sha256', this.secret).update(transactionId).digest('base64url');
  }

  grants(transactionId: string, token: string | null): boolean {
    if (token === null) return false;
    const expected = Buffer.from(this.issue(transactionId));
    const received = Buffer.from(token);
    return expected.length === received.length && timingSafeEqual(expected, received);
  }
}
