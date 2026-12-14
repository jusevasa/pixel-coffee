const WOMPI_MESSAGE = 'No pudimos procesar la tarjeta. Revisa los datos e intenta de nuevo.';

export class WompiError extends Error {
  readonly status: number;
  readonly messages: Record<string, string[]>;

  constructor(status: number, messages: Record<string, string[]> = {}) {
    super(WOMPI_MESSAGE);
    this.name = 'WompiError';
    this.status = status;
    this.messages = messages;
  }
}
