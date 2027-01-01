// A bridge request refused with an HTTP status and a `detail` message.

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}
