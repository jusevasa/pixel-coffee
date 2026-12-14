import type { ApiClient } from '@/services/api/api-client.interface';
import type { WompiClient } from '@/services/wompi/wompi-client.interface';

export interface StoreDeps {
  api: ApiClient;
  wompi: WompiClient;
  now: () => Date;
  newId: () => string;
  storage: Storage | null;
}
