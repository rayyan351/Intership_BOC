import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { startDb, stopDb } from './db';

const app = createApp();

describe('GET /health', () => {
  it('answers 503 while the database is not connected', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: 'unavailable', db: 'disconnected' });
  });

  describe('with the database connected', () => {
    beforeAll(startDb);
    afterAll(stopDb);

    it('answers 200 and is never cached', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: 'ok', db: 'connected' });
      expect(res.headers['cache-control']).toBe('no-store');
    });
  });
});
