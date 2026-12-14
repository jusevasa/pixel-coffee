const NETWORK_MESSAGE = 'No pudimos conectar con el servidor';

export class NetworkError extends Error {
  constructor(message: string = NETWORK_MESSAGE) {
    super(message);
    this.name = 'NetworkError';
  }
}
