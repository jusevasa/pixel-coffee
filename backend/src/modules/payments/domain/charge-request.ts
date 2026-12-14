export interface ChargeRequest {
  reference: string;
  amountInCents: number;
  customerEmail: string;
  customerFullName: string;
  customerPhone: string;
  cardToken: string;
  installments: number;
  acceptanceToken: string;
  personalAuthToken: string;
}
