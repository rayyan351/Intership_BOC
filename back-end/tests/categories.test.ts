// A real route against a real (in-memory) database: the first of many.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import mongoose from 'mongoose';
import { clearDb, startDb, stopDb } from './db';

const app = createApp();
// Take the model that the app already registered. Importing models/Category
// here again would make Mongoose complain that the model exists twice.
const Category = mongoose.model('Category');

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

describe('GET /api/categories', () => {
  it('returns an empty list when there are no categories', async () => {
    const res = await request(app).get('/api/categories');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('returns the newest category first', async () => {
    await Category.create({ id: 'burgers', label: 'Burgers' });
    await Category.create({ id: 'wraps', label: 'Wraps' });

    const res = await request(app).get('/api/categories');

    expect(res.body.map((c: { id: string }) => c.id)).toEqual(['wraps', 'burgers']);
  });
});

describe('POST /api/categories', () => {
  it('refuses a request without a login token', async () => {
    const res = await request(app).post('/api/categories').send({ label: 'Fries' });

    expect(res.status).toBe(401);
    expect(await Category.countDocuments()).toBe(0);
  });
});

// Known problems from the audit, fixed in Phase 1. Each todo becomes a real test then.
describe.todo('Phase 1 security fixes', () => {
  it.todo('refuses every token when JWT_SECRET is not set (no fallback secret)');
  it.todo('treats a category name like "(a+)+" as plain text, not a regular expression');
});
