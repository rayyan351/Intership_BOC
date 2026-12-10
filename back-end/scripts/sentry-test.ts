// Sends one test error to Sentry, to check that SENTRY_DSN is set up right.
//
//   npm run sentry:test
//
// A safer way to test than a /debug-sentry route: a route like that would
// also exist in production, where anyone could call it and use up your
// free 5,000 errors a month.
import 'dotenv/config';
import { Sentry } from '../instrument';

async function run() {
  if (!process.env.SENTRY_DSN) {
    console.error('SENTRY_DSN is not set. Add it to back-end/.env first.');
    process.exit(1);
  }

  const eventId = Sentry.captureException(new Error('Test error from npm run sentry:test'));
  // Wait until the event has actually been sent before the script exits.
  const sent = await Sentry.close(5000);

  console.log(sent ? `Sent. Look for event ${eventId} under Issues in Sentry.` : 'Timed out sending to Sentry.');
  process.exit(sent ? 0 : 1);
}

run();
