const UNAVAILABLE_MESSAGE = 'No pudimos conectar con la pasarela de pago';

export class TokenizationUnavailableError extends Error {
  constructor(message: string = UNAVAILABLE_MESSAGE) {
    super(message);
    this.name = 'TokenizationUnavailableError';
  }
}
