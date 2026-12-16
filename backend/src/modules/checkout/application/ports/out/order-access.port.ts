export abstract class OrderAccess {
  abstract issue(transactionId: string): string;
  abstract grants(transactionId: string, token: string | null): boolean;
}
