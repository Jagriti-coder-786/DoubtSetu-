import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { User } from '../models/User.js';
import { Token } from '../models/Token.js';
import {
  COOKIE_NAME,
  extractTokenFromRequest,
  getCookieOptions,
  issueSession,
  publicUser,
  requireAuth,
  sha256,
  verifyJwt,
} from '../middleware/auth.js';
import { getEnv } from '../config/env.js';
import { fail, str } from '../middleware/security.js';

export const authRouter = Router();

const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: true,
  legacyHeaders: false,
});

authRouter.post('/auth/register', authLimit, async (req, res) => {
  const name = str(req.body.name, 80, 1);
  const email = str(req.body.email, 254, 5).toLowerCase();
  const password = str(req.body.password, 128, 8);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw fail(400, 'Please enter a valid email address.');
  }

  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  const user = await User.create({ name, email, salt, hash });
  res.status(201);
  await issueSession(res, user);
});

authRouter.post('/auth/login', authLimit, async (req, res) => {
  const email = str(req.body.email, 254, 5).toLowerCase();
  const password = str(req.body.password, 128, 1);

  const user = await User.findOne({ email });
  const digest = scryptSync(password, user?.salt || 'invalid_salt_value', 64);
  if (!user || !timingSafeEqual(digest, Buffer.from(user.hash, 'hex'))) {
    throw fail(401, 'Invalid email or password.');
  }

  await issueSession(res, user);
});

authRouter.get('/auth/session', async (req, res) => {
  const token = extractTokenFromRequest(req);
  if (!token) return res.json({ authenticated: false, user: null });
  const payload = verifyJwt(token, getEnv().jwtSecret);
  if (!payload?.sub) return res.json({ authenticated: false, user: null });
  const record = await Token.findOne({ digest: sha256(token), expires: { $gt: new Date() } }).lean();
  if (!record) return res.json({ authenticated: false, user: null });
  const user = await User.findById(record.owner);
  if (!user) return res.json({ authenticated: false, user: null });
  res.json({ authenticated: true, user: publicUser(user) });
});

authRouter.get('/auth/me', requireAuth, (req, res) => {
  res.json(publicUser(req.user));
});

authRouter.post('/auth/logout', requireAuth, async (req, res) => {
  if (req.sessionToken) {
    await Token.deleteOne({ digest: sha256(req.sessionToken) });
  }
  const opts = getCookieOptions();
  res.clearCookie(COOKIE_NAME, { ...opts, maxAge: undefined }).json({ ok: true });
});

authRouter.patch('/profile', requireAuth, async (req, res) => {
  const user = req.user;
  if (req.body.name !== undefined) {
    user.name = str(req.body.name, 80, 1);
  }
  if (['light', 'dark'].includes(req.body.theme)) {
    user.theme = req.body.theme;
  }
  if ([15, 30, 45, 60, 90].includes(Number(req.body.target))) {
    user.target = Number(req.body.target);
  }
  if (typeof req.body.reduceMotion === 'boolean') {
    user.reduceMotion = req.body.reduceMotion;
  }
  await user.save();
  res.json(publicUser(user));
});

authRouter.post('/profile/password', requireAuth, async (req, res) => {
  const currentPassword = str(req.body.currentPassword, 128, 1);
  const newPassword = str(req.body.newPassword, 128, 8);

  const user = req.user;
  const currentDigest = scryptSync(currentPassword, user.salt, 64);
  if (!timingSafeEqual(currentDigest, Buffer.from(user.hash, 'hex'))) {
    throw fail(401, 'Current password is incorrect.');
  }

  const nextSalt = randomBytes(16).toString('hex');
  user.salt = nextSalt;
  user.hash = scryptSync(newPassword, nextSalt, 64).toString('hex');
  await user.save();
  res.json({ ok: true });
});
