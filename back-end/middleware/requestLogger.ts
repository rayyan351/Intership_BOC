// Logs one line per request and gives every request an ID.
//
// The ID is sent back in the X-Request-Id header and in error responses.
// When a customer or staff member reports "it failed", that ID finds the
// exact log lines for their request.
import { randomUUID } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import { pinoHttp } from 'pino-http';
import { logger } from '../utils/logger';

// Accept an ID sent by a proxy or the front end, but only a short, plain one,
// so nobody can inject odd characters or huge strings into the logs.
const SAFE_ID = /^[A-Za-z0-9-]{8,64}$/;

function requestId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers['x-request-id'];
  const id = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader('X-Request-Id', id);
  return id;
}

export const requestLogger = pinoHttp({
  logger,
  genReqId: requestId,
  // Put reqId on every log line written during the request, including
  // lines a controller writes with req.log.info(...).
  customProps: (req) => ({ reqId: req.id }),

  // 5xx means our bug (error), 4xx means a bad request (warn), the rest is info.
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },

  // Uptime monitors call /health every few minutes; logging each call is noise.
  autoLogging: { ignore: (req) => req.url === '/health' },

  // Keep each line small: method, path and status are what we search by.
  serializers: {
    req: (req) => ({ method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
});
