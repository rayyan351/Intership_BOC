// An error we throw on purpose, with the HTTP status and a short code the
// front end can check (for example 'NOT_FOUND' or 'OUT_OF_STOCK').
//
//   throw new AppError(404, 'NOT_FOUND', 'Order not found');
//
// The global error handler turns it into a JSON response. Any other error
// (a bug, a database failure) becomes a plain 500 whose details stay in the
// logs and are never sent to the browser.
export class AppError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}
