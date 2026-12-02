import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { getEnv } from '../config/env.js';
import { Token } from '../models/Token.js';
import { User } from '../models/User.js';
import { fail } from './security.js';

export const COOKIE_NAME = 'ds_session';
const SESSION_MS = 7 * 86400000;

export const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

export function signJwt(payload, secret, expiresInSeconds = 7 * 86400) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSeconds }));
  const data = `${header}.${body}`;
  const sig = createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyJwt(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getCookieOptions() {
  const env = getEnv();
  return {
    httpOnly: true,
    secure: env.isProd || env.crossOriginCookies,
    sameSite: env.crossOriginCookies ? 'none' : 'lax',
    path: '/',
    maxAge: SESSION_MS,
  };
}

export function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

export function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return parseCookies(req)[COOKIE_NAME] || '';
}

export const publicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  theme: u.theme || 'light',
  target: u.target || 45,
  reduceMotion: Boolean(u.reduceMotion),
  streakDays: u.streakDays || 0,
  totalStudyMinutes: u.totalStudyMinutes || 0,
});

export async function issueSession(res, user) {
  const env = getEnv();
  const jti = randomBytes(16).toString('hex');
  const jwt = signJwt({ sub: String(user._id), jti }, env.jwtSecret, Math.floor(SESSION_MS / 1000));
  await Token.create({
    owner: user._id,
    digest: sha256(jwt),
    expires: new Date(Date.now() + SESSION_MS),
  });
  res.cookie(COOKIE_NAME, jwt, getCookieOptions()).json(publicUser(user));
}

export async function requireAuth(req, _res, next) {
  try {
    const env = getEnv();
    const token = extractTokenFromRequest(req);
    if (!token) return next(fail(401, 'Sign in first'));

    const payload = verifyJwt(token, env.jwtSecret);
    if (!payload?.sub) return next(fail(401, 'Session expired'));

    const record = await Token.findOne({
      digest: sha256(token),
      expires: { $gt: new Date() },
    }).lean();
    if (!record) return next(fail(401, 'Session expired'));

    const user = await User.findById(record.owner);
    if (!user) return next(fail(401, 'Account not found'));

    req.user = user;
    req.sessionToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

export async function recordStudyActivity(userId, minutes = 5) {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const user = await User.findById(userId);
  if (!user) return;

  if (user.lastStudyDate === today) {
    user.totalStudyMinutes = (user.totalStudyMinutes || 0) + minutes;
  } else if (user.lastStudyDate === yesterday) {
    user.streakDays = (user.streakDays || 0) + 1;
    user.lastStudyDate = today;
    user.totalStudyMinutes = (user.totalStudyMinutes || 0) + minutes;
  } else {
    user.streakDays = 1;
    user.lastStudyDate = today;
    user.totalStudyMinutes = (user.totalStudyMinutes || 0) + minutes;
  }
  await user.save();
}
