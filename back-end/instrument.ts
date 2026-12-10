// Error tracking with Sentry.
//
// When something breaks in production (a 500, a crash), Sentry emails you
// with the stack trace, the route and how often it happens, instead of you
// finding out from an angry customer days later.
//
// This file is loaded first in main.ts, before Express, because Sentry hooks
// into Node's http module and can only do that if it starts first.
// Without SENTRY_DSN (your laptop, the tests) it does nothing at all.
import * as Sentry from '@sentry/node';

const dsn = process.env.SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    // Separates errors from production and from your own testing.
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
    // Render sets RENDER_GIT_COMMIT, so each error shows which deploy caused it.
    release: process.env.RENDER_GIT_COMMIT,
    // Sentry collects a lot by default. An order request carries a customer's
    // name, phone and address, so we switch off everything that could hold
    // them: request bodies, cookies, query strings, user info, local variable
    // values in stack frames, and database query data. Only the user agent
    // and content type headers are kept, which help when debugging.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { allow: ['user-agent', 'content-type'] },
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
      databaseQueryData: false,
    },
    // Errors only. Performance tracing stays off until we need it (Phase 3).
  });
}

export { Sentry };
