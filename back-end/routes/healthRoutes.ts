// GET /health tells an uptime monitor (or Render) whether the API can serve
// customers right now. It answers 200 when MongoDB is connected and 503 when
// it is not, so a monitor can alert you before customers notice.
import { Router } from 'express';
import mongoose from 'mongoose';

const DB_STATES: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const router = Router();

router.get('/', (_req, res) => {
  const db = DB_STATES[mongoose.connection.readyState] ?? 'unknown';
  const healthy = db === 'connected';

  // A health answer must always be fresh, never a cached copy.
  res.set('Cache-Control', 'no-store');
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'unavailable',
    db,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

export default router;
