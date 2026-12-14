export class RequestAbortedError extends Error {
  constructor(message: string = 'Request aborted') {
    super(message);
    this.name = 'RequestAbortedError';
  }
}
