// The last two middlewares in the app.
//
// notFound:     no route matched, so reply with a JSON 404 (Express would
//               otherwise send an HTML page the front end cannot read).
// errorHandler: every error ends up here. Express 5 forwards errors thrown
//               in async route handlers automatically, so controllers can
//               simply `throw` and do not need their own try/catch for 500s.
//
// Every error response has the same shape:
//   { "message": "...", "code": "NOT_FOUND", "requestId": "..." }
import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../utils/AppError';
import { Sentry } from '../instrument';

type Reply = { status: number; code: string; message: string };

const INTERNAL: Reply = {
  status: 500,
  code: 'INTERNAL',
  message: 'Something went wrong on our side. Please try again.',
};

// Turn any error into the status, code and message the client may see.
function toReply(err: unknown): Reply {
  if (err instanceof AppError) {
    return { status: err.status, code: err.code, message: err.message };
  }
  // A malformed id in the URL, e.g. /api/orders/abc
  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, code: 'INVALID_ID', message: `Invalid ${err.path}` };
  }
  // A document failed its schema rules (required field missing, etc.)
  if (err instanceof mongoose.Error.ValidationError) {
    return { status: 400, code: 'VALIDATION_FAILED', message: err.message };
  }
  if (typeof err === 'object' && err !== null) {
    const e = err as { code?: unknown; type?: unknown; status?: unknown; expose?: unknown; message?: unknown };
    // MongoDB unique index violation, e.g. a second branch with the same code
    if (e.code === 11000) {
      return { status: 409, code: 'DUPLICATE', message: 'That record already exists.' };
    }
    // Errors from express.json(): broken JSON or a body that is too large
    if (e.type === 'entity.parse.failed') {
      return { status: 400, code: 'INVALID_JSON', message: 'The request body is not valid JSON.' };
    }
    if (e.type === 'entity.too.large') {
      return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'The request body is too large.' };
    }
    // Other library errors that are marked safe to show (4xx from http-errors)
    if (typeof e.status === 'number' && e.status >= 400 && e.status < 500 && e.expose === true) {
      return { status: e.status, code: 'BAD_REQUEST', message: String(e.message) };
    }
  }
  return INTERNAL;
}

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  // If a response already started streaming, Express must close it itself.
  if (res.headersSent) return next(err);

  const reply = toReply(err);

  // A 500 is our bug, so: attach the real error to the request's log line
  // (with its stack trace) and report it to Sentry, tagged with the request
  // ID so the Sentry issue and the log line can be matched up.
  // 4xx answers are the caller's mistake, not ours, so they are not reported.
  // The client only ever gets the generic message and the request ID.
  if (reply.status >= 500) {
    res.err = err instanceof Error ? err : new Error(String(err));
    Sentry.captureException(err, {
      tags: { requestId: String(req.id), route: `${req.method} ${req.route?.path ?? req.path}` },
    });
  }

  res.status(reply.status).json({
    message: reply.message,
    code: reply.code,
    requestId: req.id,
  });
};
