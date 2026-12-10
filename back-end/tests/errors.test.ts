// The error handler and request IDs, tested on a tiny app with routes that
// fail on purpose, plus a few checks on the real app.
import { describe, expect, it } from 'vitest';
import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app';
import { requestLogger } from '../middleware/requestLogger';
import { errorHandler, notFound } from '../middleware/errorHandler';
import { AppError } from '../utils/AppError';

function appThatThrows(err: unknown) {
  const app = express();
  app.use(requestLogger);
  app.use(express.json());
  // Express 5 sends errors from async handlers to the error handler by itself.
  app.get('/boom', async () => {
    throw err;
  });
  app.post('/echo', (req, res) => {
    res.json(req.body);
  });
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

describe('error responses', () => {
  it('sends an AppError to the client as it is', async () => {
    const res = await request(appThatThrows(new AppError(409, 'OUT_OF_STOCK', 'Zinger is sold out'))).get('/boom');

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'OUT_OF_STOCK', message: 'Zinger is sold out' });
  });

  it('hides the details of an unexpected error', async () => {
    const res = await request(appThatThrows(new Error('connection string mongodb://admin:pw@db leaked'))).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body.code).toBe('INTERNAL');
    expect(JSON.stringify(res.body)).not.toContain('mongodb://');
  });

  it('turns a malformed id into a 400', async () => {
    const castError = new mongoose.Error.CastError('ObjectId', 'abc', '_id');
    const res = await request(appThatThrows(castError)).get('/boom');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_ID');
  });

  it('turns a duplicate key into a 409', async () => {
    const res = await request(appThatThrows(Object.assign(new Error('E11000'), { code: 11000 }))).get('/boom');

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DUPLICATE');
  });

  it('answers broken JSON with a 400', async () => {
    const res = await request(appThatThrows(null))
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"items": [');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_JSON');
  });
});

describe('request IDs', () => {
  const app = createApp();

  it('gives every response an ID and puts it in error bodies', async () => {
    const res = await request(app).get('/no-such-route');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body.code).toBe('NOT_FOUND');
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
  });

  it('keeps a safe ID sent by the caller', async () => {
    const res = await request(app).get('/no-such-route').set('X-Request-Id', 'checkout-1234abcd');

    expect(res.headers['x-request-id']).toBe('checkout-1234abcd');
  });

  it('replaces an unsafe ID with its own', async () => {
    const res = await request(app).get('/no-such-route').set('X-Request-Id', '<script>alert(1)</script>');

    expect(res.headers['x-request-id']).not.toContain('<script>');
  });
});

describe('CORS', () => {
  const app = createApp();

  it('refuses unknown websites with a 403', async () => {
    const res = await request(app).get('/api/categories').set('Origin', 'https://evil.example');

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CORS_BLOCKED');
  });

  it('allows Vercel preview deployments', async () => {
    const res = await request(app).get('/no-such-route').set('Origin', 'https://boc-git-feature.vercel.app');

    expect(res.headers['access-control-allow-origin']).toBe('https://boc-git-feature.vercel.app');
  });
});
