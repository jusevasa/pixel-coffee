export interface AcquirerEventBody {
  event: string;
  data: Record<string, unknown>;
  signature: { properties: string[]; checksum: string };
  timestamp: number;
  environment?: string;
  sent_at?: string;
}
