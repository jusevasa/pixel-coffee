export interface RefreshTransactionCommand {
  transactionId: string;
  accessToken: string | null;
}
