import type { ErrorBody } from '@/shared/http/error-body.interface';

export interface HttpError {
  status: number;
  body: ErrorBody;
}
