const REJECTED_MESSAGE = 'No pudimos procesar la tarjeta. Revisa los datos e intenta de nuevo.';

export class TokenizationRejectedError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(REJECTED_MESSAGE);
    this.name = 'TokenizationRejectedError';
    this.status = status;
  }
}
