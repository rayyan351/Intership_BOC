// One shared logger for the whole API.
//
// pino writes one JSON object per line, for example:
//   {"level":30,"time":1765380000000,"reqId":"7f3c...","msg":"request completed"}
// JSON lines can be searched and filtered on Render (or any log tool) by field,
// which plain console.log text cannot. On your own machine the output is
// piped through pino-pretty so it stays readable.
import pino from 'pino';

const isProduction = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';

export const logger = pino({
  // LOG_LEVEL can be raised to 'debug' while investigating a problem.
  // Tests stay silent so their output is only test results.
  level: process.env.LOG_LEVEL || (isTest ? 'silent' : 'info'),

  // Never write secrets into the logs, even by accident.
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.token',
    ],
    censor: '[redacted]',
  },

  transport:
    !isProduction && !isTest
      ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } }
      : undefined,
});
