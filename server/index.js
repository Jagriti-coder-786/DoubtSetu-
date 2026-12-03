import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import nodemailer from 'nodemailer';
import { randomBytes, createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  User,
  Session,
  Token,
  Document,
  Chunk,
  Chat,
  SavedExplanation,
  Quiz,
  Attempt,
  Plan,
  Resource,
  Exam,
} from './models.js';
import {
  ServiceError,
  gemini,
  embedTexts,
  embedQuery,
  topicSchema,
  tutor,
  generateQuestion,
  grade,
  generateStudyInsights,
} from './ai.js';
import { mastery, makePlan, retrieve, chunksFromPages, nextDifficulty } from './learning.js';
import { ocrPdfPages } from './ocr.js';
import { installAcademic } from './academic.js';
import { partialField } from './academic-core.js';
import { sourcePolicy, contextualQuery, chooseTopicChunks, publicTutorResponse, publicChat, gradeRecall } from './academic-quality.js';

const app = express();
const prod = process.env.NODE_ENV === 'production';
const origin = process.env.APP_ORIGIN || 'http://localhost:5173';
const secret = process.env.JWT_SECRET;

if (!secret || secret.length < 32) {
  throw Error('JWT_SECRET must contain at least 32 characters');
}
if (!process.env.MONGODB_URI) {
  throw Error('MONGODB_URI is required');
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
app.disable('x-powered-by');
if (prod) app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: prod
      ? {
          directives: {
            'script-src': ["'self'"],
            'worker-src': ["'self'", 'blob:'],
            'style-src': ["'self'", "'unsafe-inline'"],
            'img-src': ["'self'", 'data:', 'blob:'],
          },
        }
      : false,
  })
);
app.use(express.json({ limit: '160kb' }));
app.use(cookieParser());
app.use('/api', rateLimit({ windowMs: 60000, limit: 180, standardHeaders: true, legacyHeaders: false }));

function isSameHostOrigin(req, hdrOrigin) {
  try {
    const parsed = new URL(hdrOrigin);
    const host = req.get('host');
    return Boolean(host && parsed.host === host);
  } catch {
    return false;
  }
}

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const hdrOrigin = req.headers.origin;
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && hdrOrigin) {
    if (hdrOrigin !== origin && !isSameHostOrigin(req, hdrOrigin)) {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
  }
  next();
});

const fail = (status, message) => {
  throw new ServiceError(status, message);
};
const hash = (s) => createHash('sha256').update(s).digest('hex');
const random = () => randomBytes(32).toString('hex');
const secureCookie = prod && (process.env.SECURE_COOKIES === 'true' || origin.startsWith('https://'));
const cookie = { httpOnly: true, secure: secureCookie, sameSite: 'strict', path: '/api/auth' };
const accessCookie = { ...cookie, path: '/api' };

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  verified: u.verified,
  course: u.course || '',
  year: u.year || '',
  hasAvatar: Boolean(u.avatarFileId),
  avatarUrl: u.avatarFileId ? `/api/profile/avatar?v=${new Date(u.updatedAt || Date.now()).getTime()}` : '',
  preferences: u.preferences,
});

const passwordSchema = z
  .string()
  .min(8)
  .max(72)
  .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'Password must be at most 72 UTF-8 bytes');
const emailSchema = z
  .string()
  .email()
  .max(254)
  .transform((s) => s.trim().toLowerCase());
const oid = z.string().regex(/^[a-f0-9]{24}$/i);
const str = (n = 2000) => z.string().trim().min(1).max(n);
const parse = (schema, v) => schema.parse(v);
const id = (v) => parse(oid, v);
const validPage = (d, p) => {
  if (p < 1 || p > d.pages) fail(400, 'Page out of range');
};

const dummyHash = await bcrypt.hash(random(), 12);
const authLimit = rateLimit({ windowMs: 15 * 60000, limit: 45, standardHeaders: true, legacyHeaders: false });
const aiLimit = rateLimit({ windowMs: 60000, limit: 15, standardHeaders: true, legacyHeaders: false });

async function withOptionalTransaction(fn) {
  const topologyType = mongoose.connection?.client?.topology?.description?.type;
  const supportsTx = topologyType && topologyType !== 'Single' && topologyType !== 'Unknown';
  if (!supportsTx) return fn(null);
  const dbSession = await mongoose.startSession();
  try {
    let out;
    await dbSession.withTransaction(async () => {
      out = await fn(dbSession);
    });
    return out;
  } catch (err) {
    if (String(err?.message || '').includes('Transaction numbers are only allowed')) {
      return fn(null);
    }
    throw err;
  } finally {
    await dbSession.endSession();
  }
}

function issueAccess(res, u, s) {
  res.cookie(
    'ds_access',
    jwt.sign({ sub: u.id, sid: s.id }, secret, {
      expiresIn: '15m',
      issuer: 'doubtsetu',
      audience: 'doubtsetu-web',
      algorithm: 'HS256',
    }),
    { ...accessCookie, maxAge: 900000 }
  );
}

async function newSession(req, res, u) {
  const raw = random();
  const s = await Session.create({
    user: u.id,
    hash: hash(raw),
    previousHashes: [],
    agent: (req.get('user-agent') || 'Unknown browser').slice(0, 300),
    expires: new Date(Date.now() + 30 * 86400000),
  });
  res.cookie('ds_refresh', raw, { ...cookie, maxAge: 30 * 86400000 });
  issueAccess(res, u, s);
}

async function resolveUserFromAccess(req) {
  try {
    const p = jwt.verify(req.cookies.ds_access || '', secret, {
      issuer: 'doubtsetu',
      audience: 'doubtsetu-web',
      algorithms: ['HS256'],
    });
    const [u, s] = await Promise.all([
      User.findById(p.sub),
      Session.findOne({ _id: p.sid, user: p.sub, expires: { $gt: new Date() } }),
    ]);
    if (!u || !s) return null;
    return { user: u, sid: s.id };
  } catch {
    return null;
  }
}

async function auth(req, _res, next) {
  const resolved = await resolveUserFromAccess(req);
  if (!resolved) return next(new ServiceError(401, 'Sign in required'));
  req.user = resolved.user;
  req.sid = resolved.sid;
  next();
}

function clear(res) {
  res.clearCookie('ds_access', accessCookie);
  res.clearCookie('ds_refresh', cookie);
}

async function sendMail(to, subject, text) {
  if (!process.env.SMTP_HOST || !process.env.MAIL_FROM) {
    fail(503, 'Email delivery is not configured on this server.');
  }
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  await transport.sendMail({ from: process.env.MAIL_FROM, to, subject, text });
}

async function emailToken(u, kind, value, to) {
  const raw = random();
  await Token.deleteMany({ user: u.id, kind });
  await Token.create({
    user: u.id,
    hash: hash(raw),
    kind,
    value,
    expires: new Date(Date.now() + 30 * 60000),
  });
  await sendMail(
    to,
    'DoubtSetu account confirmation',
    `${origin}/auth?${kind}=${raw}\nThis link expires in 30 minutes.`
  );
}

app.get('/api/health', (_req, res) =>
  res.json({
    database: mongoose.connection.readyState === 1 ? 'connected' : 'unavailable',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL),
    emailConfigured: Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM),
    model: process.env.GEMINI_MODEL || null,
  })
);

// Non-401 session probe for initial browser boot
app.get('/api/auth/session', async (req, res) => {
  const resolved = await resolveUserFromAccess(req);
  if (resolved) {
    return res.json({ authenticated: true, user: publicUser(resolved.user) });
  }
  // Try transparent refresh rotation if refresh cookie exists
  const raw = req.cookies.ds_refresh;
  if (!raw) return res.json({ authenticated: false, user: null });

  const oldHash = hash(raw);
  const reused = await Session.findOne({ previousHashes: oldHash });
  if (reused) {
    await Session.deleteOne({ _id: reused._id });
    clear(res);
    return res.json({ authenticated: false, user: null, revoked: true });
  }

  const next = random();
  const expires = new Date(Date.now() + 30 * 86400000);
  const s = await Session.findOneAndUpdate(
    { hash: oldHash, expires: { $gt: new Date() } },
    { $set: { hash: hash(next), expires }, $push: { previousHashes: { $each: [oldHash], $slice: -10 } } },
    { new: true }
  );
  if (!s) {
    clear(res);
    return res.json({ authenticated: false, user: null });
  }
  const u = await User.findById(s.user);
  if (!u) {
    clear(res);
    return res.json({ authenticated: false, user: null });
  }
  res.cookie('ds_refresh', next, { ...cookie, maxAge: 30 * 86400000 });
  issueAccess(res, u, s);
  return res.json({ authenticated: true, user: publicUser(u) });
});

app.post('/api/auth/register', authLimit, async (req, res) => {
  const b = parse(z.object({ name: str(80), email: emailSchema, password: passwordSchema }), req.body);
  if (await User.exists({ email: b.email })) fail(409, 'Account already exists');
  const u = await User.create({ ...b, password: await bcrypt.hash(b.password, 12) });
  await newSession(req, res, u);
  res.status(201).json(publicUser(u));
});

app.post('/api/auth/login', authLimit, async (req, res) => {
  const b = parse(z.object({ email: emailSchema, password: z.string().max(72) }), req.body);
  const u = await User.findOne({ email: b.email }).select('+password');
  const matched = await bcrypt.compare(b.password, u?.password || dummyHash);
  if (!u || !matched) fail(401, 'Invalid email or password');
  await newSession(req, res, u);
  res.json(publicUser(u));
});

app.post('/api/auth/refresh', authLimit, async (req, res) => {
  const raw = req.cookies.ds_refresh;
  if (!raw) fail(401, 'No session');
  const oldHash = hash(raw);

  // Refresh token reuse detection
  const reused = await Session.findOne({ previousHashes: oldHash });
  if (reused) {
    await Session.deleteOne({ _id: reused._id });
    clear(res);
    fail(401, 'Refresh token reuse detected — session revoked for security');
  }

  const next = random();
  const expires = new Date(Date.now() + 30 * 86400000);
  const s = await Session.findOneAndUpdate(
    { hash: oldHash, expires: { $gt: new Date() } },
    { $set: { hash: hash(next), expires }, $push: { previousHashes: { $each: [oldHash], $slice: -10 } } },
    { new: true }
  );
  if (!s) fail(401, 'Session expired');
  const u = await User.findById(s.user);
  if (!u) fail(401, 'Account not found');
  res.cookie('ds_refresh', next, { ...cookie, maxAge: 30 * 86400000 });
  issueAccess(res, u, s);
  res.json(publicUser(u));
});

app.post('/api/auth/logout', async (req, res) => {
  if (req.cookies.ds_refresh) {
    const h = hash(req.cookies.ds_refresh);
    await Session.deleteOne({ $or: [{ hash: h }, { previousHashes: h }] });
  }
  clear(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', auth, (req, res) => res.json(publicUser(req.user)));

app.post('/api/auth/forgot', authLimit, async (req, res) => {
  const b = parse(z.object({ email: emailSchema }), req.body);
  if (!process.env.SMTP_HOST || !process.env.MAIL_FROM) {
    fail(503, 'Email recovery is not configured on this server.');
  }
  const u = await User.findOne({ email: b.email });
  if (u) await emailToken(u, 'reset', '', u.email);
  res.json({ message: 'If this address is registered, a reset link will be sent.' });
});

app.post('/api/auth/reset', authLimit, async (req, res) => {
  const b = parse(z.object({ token: str(128), password: passwordSchema }), req.body);
  const t = await Token.findOneAndDelete({
    kind: 'reset',
    hash: hash(b.token),
    expires: { $gt: new Date() },
  });
  if (!t) fail(400, 'Invalid or expired reset link');
  await User.updateOne({ _id: t.user }, { $set: { password: await bcrypt.hash(b.password, 12) } });
  await Session.deleteMany({ user: t.user });
  clear(res);
  res.json({ ok: true });
});

app.post('/api/auth/verify', auth, async (req, res) => {
  await emailToken(req.user, 'verify', '', req.user.email);
  res.json({ ok: true });
});

app.post('/api/auth/confirm-email', authLimit, async (req, res) => {
  const b = parse(z.object({ token: str(128), kind: z.enum(['verify', 'change']) }), req.body);
  const t = await Token.findOneAndDelete({
    kind: b.kind,
    hash: hash(b.token),
    expires: { $gt: new Date() },
  });
  if (!t) fail(400, 'Invalid or expired confirmation link');
  await User.updateOne(
    { _id: t.user },
    { $set: { verified: true, ...(b.kind === 'change' ? { email: t.value } : {}) } }
  );
  if (b.kind === 'change') await Session.deleteMany({ user: t.user });
  res.json({ ok: true });
});

// Authenticated API Router
const api = express.Router();
app.use('/api', api);
api.use(auth);

const owner = (req) => req.user.id;
const owned = async (Model, req, key = req.params.id, extra = {}) => {
  const d = await Model.findOne({ _id: id(key), user: owner(req), ...extra });
  if (!d) fail(404, 'Resource not found');
  return d;
};

// Profile, Avatar & Preferences
const avatarBucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'avatars' });
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1 },
});

function detectImageType(buf) {
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

api.post('/profile/avatar', avatarUpload.single('avatar'), async (req, res) => {
  if (!req.file) fail(400, 'Choose an image file (PNG, JPEG, or WebP up to 1 MB).');
  const mime = detectImageType(req.file.buffer);
  if (!mime) fail(400, 'Only PNG, JPEG, or WebP images are supported.');

  const prevId = req.user.avatarFileId;
  const stream = avatarBucket().openUploadStream(`avatar-${req.user.id}`, {
    metadata: { user: owner(req), contentType: mime },
  });
  await pipeline(Readable.from([req.file.buffer]), stream);

  req.user.avatarFileId = stream.id;
  await req.user.save();
  if (prevId) {
    await avatarBucket().delete(prevId).catch(() => {});
  }
  res.json(publicUser(req.user));
});

api.get('/profile/avatar', async (req, res) => {
  if (!req.user.avatarFileId) fail(404, 'No avatar uploaded');
  const files = await avatarBucket().find({ _id: req.user.avatarFileId }).toArray();
  const mime = files[0]?.metadata?.contentType || 'image/png';
  res.type(mime);
  res.set('Cache-Control', 'private, max-age=3600');
  try {
    await pipeline(avatarBucket().openDownloadStream(req.user.avatarFileId), res);
  } catch (err) {
    if (err.code !== 'ERR_STREAM_PREMATURE_CLOSE' && !res.destroyed) throw err;
  }
});

api.delete('/profile/avatar', async (req, res) => {
  if (req.user.avatarFileId) {
    await avatarBucket().delete(req.user.avatarFileId).catch(() => {});
    req.user.avatarFileId = null;
    await req.user.save();
  }
  res.json(publicUser(req.user));
});

api.patch('/profile', async (req, res) => {
  const b = parse(
    z.object({
      name: str(80),
      course: z.string().max(100),
      year: z.string().max(50),
    }),
    req.body
  );
  Object.assign(req.user, b);
  await req.user.save();
  res.json(publicUser(req.user));
});

api.patch('/preferences', async (req, res) => {
  const b = parse(
    z
      .object({
        theme: z.enum(['light', 'dark', 'system']),
        motion: z.boolean(),
        language: z.enum(['English', 'Hindi', 'Hinglish']),
        mode: z.enum(['guided', 'direct']),
        minutes: z.number().int().min(15).max(180),
        difficulty: z.enum(['adaptive', 'easy', 'medium', 'hard']),
        darkReader: z.boolean(),
        reminders: z.boolean(),
        weekly: z.boolean(),
      })
      .partial(),
    req.body
  );
  for (const [k, v] of Object.entries(b)) req.user.set('preferences.' + k, v);
  await req.user.save();
  res.json(publicUser(req.user));
});

async function reauth(req, p) {
  const u = await User.findById(owner(req)).select('+password');
  if (!(await bcrypt.compare(p, u.password))) fail(403, 'Current password incorrect');
  return u;
}

api.post('/security/password', authLimit, async (req, res) => {
  const b = parse(z.object({ current: z.string().max(72), password: passwordSchema }), req.body);
  const u = await reauth(req, b.current);
  u.password = await bcrypt.hash(b.password, 12);
  await u.save();
  await Session.deleteMany({ user: u.id, _id: { $ne: req.sid } });
  res.json({ ok: true });
});

api.post('/security/email', authLimit, async (req, res) => {
  const b = parse(z.object({ current: z.string().max(72), email: emailSchema }), req.body);
  await reauth(req, b.current);
  if (await User.exists({ email: b.email })) fail(409, 'Email already registered');
  await emailToken(req.user, 'change', b.email, b.email);
  res.json({ ok: true });
});

api.get('/sessions', async (req, res) => {
  const list = await Session.find({ user: owner(req), expires: { $gt: new Date() } }).select(
    'agent createdAt expires'
  );
  res.json(
    list.map((s) => ({
      id: s.id,
      agent: s.agent,
      createdAt: s.createdAt,
      expires: s.expires,
      current: s.id === req.sid,
    }))
  );
});

api.delete('/sessions/:id', async (req, res) => {
  const s = await owned(Session, req);
  await s.deleteOne();
  if (s.id === req.sid) clear(res);
  res.json({ ok: true });
});

api.delete('/sessions', async (req, res) => {
  await Session.deleteMany({ user: owner(req), _id: { $ne: req.sid } });
  res.json({ ok: true });
});

// Document Lifecycle & OCR + Hybrid Vector Indexing
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'pdfs' });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });

api.get('/documents', async (req, res) => {
  res.json(await Document.find({ user: owner(req) }).select('-hash -fileId').sort({ createdAt: -1 }));
});

api.post('/documents', upload.single('pdf'), async (req, res) => {
  if (!req.file || !req.file.buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    fail(400, 'A valid PDF is required');
  }
  const h = hash(req.file.buffer);
  if (await Document.exists({ user: owner(req), hash: h })) {
    fail(409, 'This PDF is already in your library');
  }
  const stream = bucket().openUploadStream(req.file.originalname, { metadata: { user: owner(req) } });
  await pipeline(Readable.from([req.file.buffer]), stream);
  try {
    const d = await Document.create({
      user: owner(req),
      hash: h,
      fileId: stream.id,
      name: req.file.originalname.replace(/\.pdf$/i, '').slice(0, 200),
      size: req.file.size,
    });
    res.status(201).json(d);
  } catch (e) {
    await bucket().delete(stream.id);
    throw e;
  }
});

async function readFile(d) {
  const buffers = [];
  for await (const c of bucket().openDownloadStream(d.fileId)) buffers.push(c);
  return Buffer.concat(buffers);
}

api.get('/documents/:id', async (req, res) => {
  res.json(await owned(Document, req));
});

api.get('/documents/:id/pdf', async (req, res) => {
  const d = await owned(Document, req);
  res.type('application/pdf');
  res.set('Content-Disposition', 'inline');
  try {
    await pipeline(bucket().openDownloadStream(d.fileId), res);
  } catch (err) {
    if (err.code !== 'ERR_STREAM_PREMATURE_CLOSE' && !res.destroyed) throw err;
  }
});

api.post('/documents/:id/process', aiLimit, async (req, res) => {
  const d = await owned(Document, req);
  const locked = await Document.findOneAndUpdate(
    {
      _id: d.id,
      user: owner(req),
      $or: [
        { status: { $in: ['uploaded', 'failed'] } },
        { status: { $in: ['extracting', 'analyzing', 'indexing'] }, updatedAt: { $lt: new Date(Date.now() - 15 * 60000) } },
      ],
    },
    { $set: { status: 'extracting', error: '' } },
    { new: true }
  );
  if (!locked) fail(409, 'Already processing or indexed');

  let pdf;
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdf = await pdfjs.getDocument({
      data: new Uint8Array(await readFile(d)),
      isEvalSupported: false,
      useSystemFonts: true,
    }).promise;

    if (pdf.numPages > 300) fail(400, 'PDF exceeds the 300-page processing limit');

    const pages = [];
    const scannedPages = [];
    let chars = 0;

    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const text = content.items.map((x) => x.str || '').join(' ').trim();
      chars += text.length;
      if (chars > 1500000) fail(400, 'PDF contains too much text; split it into chapters');
      pages.push({ page: p, text });
      if (text.length < 20) scannedPages.push(p);
      page.cleanup();
    }

    let ocrApplied = false;
    if (scannedPages.length && (chars < 40 || scannedPages.length === pdf.numPages)) {
      const ocrTexts = await ocrPdfPages(pdf, scannedPages);
      for (const [pageNum, ocrText] of ocrTexts.entries()) {
        const entry = pages.find((x) => x.page === pageNum);
        if (entry && ocrText) {
          entry.text = ocrText;
          chars += ocrText.length;
          ocrApplied = true;
        }
      }
    }

    if (chars < 20) {
      fail(422, 'No readable text found even after OCR check. Ensure the PDF contains legible text or clear scans.');
    }

    d.pages = pdf.numPages;
    d.ocrApplied = ocrApplied;
    d.status = 'analyzing';
    await d.save();

    const summaries = pages
      .filter((p) => p.text.trim())
      .map((p) => ({
        page: p.page,
        text: p.text.length > 2400 ? p.text.slice(0, 1200) + '\n' + p.text.slice(-1200) : p.text,
      }));
    const found = [];
    const foundChapters = [];
    let subject = '';
    let materialKind = 'study_material';
    for (let i = 0; i < summaries.length; i += 16) {
      const batch = summaries.slice(i, i + 16);
      const info = await gemini(
        'Identify syllabus subject, whether this is a syllabus-only outline or detailed study_material, chapter organization, and distinct topics with optional subtopics and prerequisites from these numbered PDF excerpts. Return {subject:string, materialKind:"study_material"|"syllabus", chapters:[{title:string, page:number, topics:string[]}], topics:[{name:string, page:number, chapter:string, subtopics:string[], prerequisites:string[]}]}. Use only page numbers present in this batch.',
        { pages: batch, previousSubject: subject },
        topicSchema
      );
      if (!subject) subject = info.subject;
      if (info.materialKind === 'syllabus') materialKind = 'syllabus';
      found.push(...info.topics.filter((t) => batch.some((p) => p.page === t.page)));
      foundChapters.push(...(info.chapters || []).filter((c) => batch.some((p) => p.page === c.page)));
    }

    d.topics = found.filter(
      (t, i, a) => a.findIndex((x) => x.name.trim().toLowerCase() === t.name.trim().toLowerCase()) === i
    );
    if (!d.topics.length) fail(502, 'No valid topic page mappings returned');

    d.chapters = foundChapters;
    d.subject = subject;
    d.materialKind = materialKind === 'syllabus' || chars / pdf.numPages < 250 ? 'syllabus' : 'study_material';
    d.status = 'indexing';
    await d.save();

    const rawChunks = chunksFromPages(pages);
    const vectors = await embedTexts(
      rawChunks.map((c) => c.text),
      'RETRIEVAL_DOCUMENT'
    );

    await Chunk.deleteMany({ user: owner(req), documentId: d.id });
    await Chunk.insertMany(
      rawChunks.map((c, idx) => ({
        ...c,
        user: owner(req),
        documentId: d.id,
        embedding: vectors[idx] || [],
      }))
    );

    d.status = 'ready';
    await d.save();
    res.json(d);
  } catch (e) {
    d.status = 'failed';
    d.error =
      e instanceof ServiceError
        ? e.message
        : 'PDF processing failed. Check whether the document is encrypted or damaged.';
    await d.save();
    throw new ServiceError(e.status || 422, d.error);
  } finally {
    if (pdf) await pdf.destroy();
  }
});

api.patch('/documents/:id', async (req, res) => {
  const d = await owned(Document, req);
  const b = parse(
    z.object({
      name: str(200).optional(),
      position: z.number().int().positive().optional(),
      bookmarks: z.array(z.number().int().positive()).max(300).optional(),
      notes: z
        .array(
          z.object({
            page: z.number().int().positive(),
            text: str(4000),
            at: z.string().datetime().optional(),
          })
        )
        .max(200)
        .optional(),
    }),
    req.body
  );
  if (b.position) validPage(d, b.position);
  for (const p of [...(b.bookmarks || []), ...(b.notes || []).map((n) => n.page)]) validPage(d, p);
  Object.assign(d, b);
  await d.save();
  res.json(d);
});

async function removeDoc(d) {
  await bucket()
    .delete(d.fileId)
    .catch((e) => {
      if (!String(e.message).includes('FileNotFound')) throw e;
    });
  await withOptionalTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    await Promise.all([
      Chunk.deleteMany({ user: d.user, documentId: d.id }, opts),
      Attempt.deleteMany({ user: d.user, documentId: d.id }, opts),
      Quiz.deleteMany({ user: d.user, documentId: d.id }, opts),
      Chat.deleteMany({ user: d.user, sources: d._id }, opts),
      SavedExplanation.deleteMany({ user: d.user, documentId: d._id }, opts),
      Resource.deleteMany({ user: d.user, $or: [{ documentId: d.id }, { 'items.citations.documentId': d.id }] }, opts),
      Exam.deleteMany({ user: d.user, documentId: d.id }, opts),
      Plan.updateMany({ user: d.user }, { $pull: { tasks: { documentId: d.id } } }, opts),
    ]);
    await d.deleteOne(opts);
  });
}

api.delete('/documents/:id', async (req, res) => {
  const d = await owned(Document, req);
  if (['extracting', 'analyzing', 'indexing'].includes(d.status) && Date.now() - +d.updatedAt < 900000) {
    fail(409, 'Wait for processing to finish');
  }
  await removeDoc(d);
  res.json({ ok: true });
});

// Hybrid Context Retrieval
async function context(req, ids, query, page, selection, topicId) {
  const unique = [...new Set(ids.map(id))];
  const docs = await Document.find({ _id: { $in: unique }, user: owner(req), status: 'ready' });
  if (docs.length !== unique.length || !docs.length) fail(400, 'Select indexed documents you own');
  if (page && docs.length !== 1) fail(400, 'Page scope requires a single document');
  if (page) validPage(docs[0], page);

  let pageFilter = page ? { page } : {};
  if (topicId) {
    if (docs.length !== 1 || page || selection) fail(400, 'Topic scope requires one document');
    const topic = docs[0].topics.id(topicId);
    if (!topic) fail(404, 'Topic not found');
    const next = docs[0].topics.filter((t) => t.page > topic.page).sort((a, b) => a.page - b.page)[0];
    pageFilter = { page: { $gte: topic.page, ...(next ? { $lt: next.page } : {}) } };
  }

  const chunks = await Chunk.find({
    user: owner(req),
    documentId: { $in: unique },
    ...pageFilter,
  })
    .select('documentId page text embedding')
    .lean();

  let list = chunks.map((c) => ({
    id: String(c._id),
    documentId: String(c.documentId),
    page: c.page,
    text: c.text,
    embedding: c.embedding || [],
  }));

  if (selection) {
    const norm = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();
    const found = list.filter((c) => norm(c.text).includes(norm(selection)));
    if (!found.length) {
      fail(422, 'Selected text could not be located in the extracted PDF. Use page scope instead.');
    }
    list = found.map((c) => ({ ...c, text: selection }));
  }

  const queryVec = await embedQuery(query).catch(() => []);
  return retrieve(list, query, 12, queryVec).map(({ id: cid, documentId, page: p, text }) => ({
    id: cid,
    documentId,
    page: p,
    text,
  }));
}

// Tutor, Chats & Saved Explanations
api.get('/chats', async (req, res) => {
  res.json(await Chat.find({ user: owner(req) }).select('title updatedAt sources').sort({ updatedAt: -1 }));
});

api.get('/chats/:id', async (req, res) => {
  res.json(publicChat(await owned(Chat, req)));
});

api.patch('/chats/:id', async (req, res) => {
  const c = await owned(Chat, req);
  const b = parse(z.object({ title: str(120) }), req.body);
  c.title = b.title;
  await c.save();
  res.json(publicChat(c));
});

api.delete('/chats/:id', async (req, res) => {
  await (await owned(Chat, req)).deleteOne();
  res.json({ ok: true });
});

api.delete('/chats', async (req, res) => {
  await Chat.deleteMany({ user: owner(req) });
  res.json({ ok: true });
});

api.get('/saved-explanations', async (req, res) => {
  res.json(await SavedExplanation.find({ user: owner(req) }).sort({ createdAt: -1 }).limit(100));
});

api.post('/saved-explanations', async (req, res) => {
  const b = parse(
    z.object({
      title: str(180),
      question: str(4000),
      mode: z.enum(['guided', 'direct']).optional().default('guided'),
      language: z.string().max(40).optional().default('English'),
      chatId: oid.optional().nullable(),
      documentId: oid.optional().nullable(),
      response: z.record(z.any()),
    }),
    req.body
  );
  const saved = await SavedExplanation.create({ ...b, user: owner(req) });
  res.status(201).json(saved);
});

api.delete('/saved-explanations/:id', async (req, res) => {
  await (await owned(SavedExplanation, req)).deleteOne();
  res.json({ ok: true });
});

api.post('/tutor', aiLimit, async (req, res) => {
  const b = parse(
    z.object({
      question: str(4000),
      sources: z.array(oid).min(1).max(8),
      resourceIds: z.array(oid).max(8).optional().default([]),
      sourcePolicy: z.enum(['strict','academic']).optional(),
      chatId: oid.optional(),
      page: z.number().int().positive().optional(),
      selection: str(1200).optional(),
      topicId: oid.optional(),
      mode: z.enum(['guided', 'direct']).optional(),
    }),
    req.body
  );

  let chat = b.chatId ? await owned(Chat, req, b.chatId) : null;
  if (chat && chat.messages.length >= 80) fail(400, 'Start a new session to continue.');

  const selected = await Document.find({_id:{$in:b.sources},user:owner(req),status:'ready'});
  if(selected.length !== new Set(b.sources).size) fail(400,'Select indexed documents you own');
  const policy = sourcePolicy(b.sourcePolicy, selected);
  const resources = await Resource.find({_id:{$in:b.resourceIds},user:owner(req),documentId:{$in:b.sources}}).lean();
  if(resources.length !== new Set(b.resourceIds).size) fail(400,'Choose saved resources belonging to the selected PDFs');
  const resourceContext = policy === 'academic' ? resources.map(r=>({title:r.title, items:(r.items||[]).slice(0,12).map(i=>({title:i.title,body:String(i.body||'').slice(0,1500)}))})) : [];
  const query = contextualQuery(b.question,chat?.messages||[]);
  const ctx = await context(req, b.sources, query, b.page, b.selection, b.topicId);
  const stream = req.get('accept') === 'text/event-stream';
  const abortController = new AbortController();

  if (stream) {
    res.on('close', () => { if(!res.writableEnded) abortController.abort(); });
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
  }

  const emit = (type, data) => {
    if (!res.writableEnded && !res.destroyed) {
      res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };

  if (stream) emit('progress', { phase: 'retrieved', chunks: ctx.length });
  const heartbeat = stream ? setInterval(()=>{if(!res.destroyed&&!res.writableEnded)res.write(': keepalive\n\n');},10000) : null;

  try {
    const response = await tutor({
      question: b.question,
      context: ctx,
      policy,
      resourceContext,
      history: (chat?.messages || []).slice(-8).map((m) => ({ role: m.role, text: m.text })),
      mode: b.mode || req.user.preferences.mode,
      language: req.user.preferences.language,
      onChunk: stream
        ? (length, raw) =>
            emit('progress', {
              phase: 'generating',
              characters: length,
              preview: partialField(
                raw,
                (b.mode || req.user.preferences.mode) === 'guided' ? 'hint' : 'explanation'
              ),
            })
        : undefined,
      signal: stream ? abortController.signal : undefined,
    });

    if (!chat) chat = new Chat({ user: owner(req), title: b.question.slice(0, 100), sources: b.sources });
    if(response.practiceQuestion) {
      const doc = selected.length===1 ? selected[0] : null;
      const topic = doc && (b.topicId ? doc.topics.id(b.topicId) : doc.topics.length===1 ? doc.topics[0] : null);
      response.practiceQuestion = {...response.practiceQuestion,id:randomBytes(16).toString('hex'),documentId:doc?.id||null,topicId:topic?.id||null};
    }
    chat.sources = [...new Set([...chat.sources.map(String), ...b.sources])];
    chat.resourceIds=b.resourceIds; chat.sourcePolicy=policy;
    const turn = [
      { role: 'user', text: b.question, at: new Date() },
      {
        role: 'assistant',
        text: response.explanation,
        response,
        mode: b.mode || req.user.preferences.mode,
        at: new Date(),
      },
    ];
    if (chat.isNew) {
      chat.messages.push(...turn);
      await chat.save();
    } else {
      const updated = await Chat.findOneAndUpdate(
        { _id: chat.id, user: owner(req), __v: chat.__v },
        { $push: { messages: { $each: turn } }, $addToSet: { sources: { $each: b.sources } }, $set:{resourceIds:b.resourceIds,sourcePolicy:policy}, $inc: { __v: 1 } },
        { new: true }
      );
      if (!updated) fail(409, 'Conversation changed during generation. Reopen and retry.');
      chat = updated;
    }

    const result = { chatId: chat.id, response: publicTutorResponse(response) };
    if (stream) {
      emit('result', result);
      res.end();
    } else {
      res.json(result);
    }
  } catch (e) {
    if (!stream) throw e;
    if (!res.destroyed && !res.writableEnded) {
      emit('error', { error: abortController.signal.aborted ? 'Generation stopped.' : e instanceof ServiceError ? e.message : 'Could not complete the AI request.' });
      res.end();
    }
  } finally { if(heartbeat)clearInterval(heartbeat); }
});

// Embedded active recall check inside AI Tutor
api.post('/tutor/practice', async (req,res)=>{
  const b=parse(z.object({chatId:oid,practiceId:z.string().regex(/^[a-f0-9]{32}$/),answer:str(300)}),req.body);
  const chat=await owned(Chat,req,b.chatId);
  const practice=chat.messages.find(m=>m.role==='assistant'&&m.response?.practiceQuestion?.id===b.practiceId)?.response.practiceQuestion;
  if(!practice)fail(404,'Recall question not found. Generate a fresh explanation.');
  let result;try{result=gradeRecall(practice,b.answer)}catch{fail(400,'Invalid recall answer')}
  let recorded=false;
  if(practice.documentId&&practice.topicId){
    const d=await Document.findOne({_id:practice.documentId,user:owner(req),status:'ready'});
    if(d?.topics.id(practice.topicId)){
      const key=`tutor:${owner(req)}:${b.practiceId}`;
      try { await Attempt.updateOne({attemptKey:key,user:owner(req)},{$setOnInsert:{user:owner(req),documentId:d._id,topicId:practice.topicId,score:result.correct?1:0,difficulty:2,hints:0,at:new Date(),origin:'tutor'}},{upsert:true}); } catch(e) { if(e.code!==11000)throw e; }
      const stored=await Attempt.findOne({attemptKey:key,user:owner(req)});
      if(!stored)fail(409,'Could not record recall. Retry.');
      result.correct=stored.score===1;recorded=true;
    }
  }
  res.json({...result,recorded});
});

// Adaptive Assessments
async function questionFor(req, q) {
  const d = await owned(Document, req, String(q.documentId), { status: 'ready' });
  const topic = q.topicId ? d.topics.id(q.topicId) : null;
  if (q.topicId && !topic) fail(404, 'Topic not found');
  const ctx = await context(req, [d.id], topic?.name || q.topic || d.name, undefined, undefined, topic?.id);
  const item = await generateQuestion(
    ctx,
    topic?.name || q.topic,
    q.level,
    q.format,
    q.questions.map((x) => x.question),
    req.user.preferences.language, sourcePolicy(undefined,[d])
  );
  if (q.questions.some((x) => x.question.trim().toLowerCase() === item.question.trim().toLowerCase())) {
    fail(502, 'Gemini repeated a question. Retry generation.');
  }
  return { ...item, hintsUsed: 0 };
}

const publicQuiz = (q) => {
  const pending = q.status === 'active' && q.questions.length > q.attempts.length ? q.questions.at(-1) : null;
  return {
    id: q.id,
    documentId: q.documentId,
    topicId: q.topicId,
    topic: q.topic,
    count: q.count,
    level: q.level,
    adaptive: q.adaptive,
    format: q.format,
    status: q.status,
    attempts: q.attempts,
    question: pending
      ? {
          question: pending.question,
          options: pending.options,
          level: pending.level,
          format: pending.format,
          language: pending.language || '',
          starterCode: pending.starterCode || '',
          hintsUsed: pending.hintsUsed || 0,
          supplementary: Boolean(pending.supplementary),
          hintRevealed: pending.hintsUsed > 0 ? pending.hint : '',
        }
      : null,
  };
};

api.get('/quizzes', async (req, res) => {
  res.json((await Quiz.find({ user: owner(req) }).sort({ updatedAt: -1 }).limit(100)).map(publicQuiz));
});

api.get('/quizzes/:id', async (req, res) => {
  res.json(publicQuiz(await owned(Quiz, req)));
});

api.post('/quizzes', aiLimit, async (req, res) => {
  const b = parse(
    z.object({
      documentId: oid,
      topicId: oid.optional(),
      count: z.number().int().min(1).max(20),
      level: z.number().int().min(1).max(3),
      adaptive: z.boolean(),
      format: z.enum([
        'mcq',
        'tf',
        'msq',
        'fill_blank',
        'numeric',
        'short',
        'descriptive',
        'application',
        'programming',
        'mixed',
      ]),
    }),
    req.body
  );
  const d = await owned(Document, req, b.documentId, { status: 'ready' });
  const t = b.topicId ? d.topics.id(b.topicId) : null;
  if (b.topicId && !t) fail(404, 'Topic not found');
  if (!t) fail(400, 'Select a topic to track mastery accurately');
  const q = new Quiz({ ...b, user: owner(req), topic: t.name, questions: [], attempts: [] });
  q.questions.push(await questionFor(req, q));
  await q.save();
  res.status(201).json(publicQuiz(q));
});

api.post('/quizzes/:id/hint', async (req, res) => {
  const q = await owned(Quiz, req);
  if (q.status !== 'active' || q.questions.length <= q.attempts.length) {
    fail(409, 'No pending question to hint.');
  }
  const idx = q.questions.length - 1;
  const current = q.questions[idx];
  const hint = current.hint || `Review page ${current.citations?.[0]?.page || 1} of your study notes.`;
  await Quiz.updateOne(
    { _id: q.id, user: owner(req) },
    { $set: { [`questions.${idx}.hintsUsed`]: Math.min(2, (current.hintsUsed || 0) + 1), [`questions.${idx}.hint`]: hint } }
  );
  res.json({ hint });
});

api.post('/quizzes/:id/answer', aiLimit, async (req, res) => {
  const q = await owned(Quiz, req);
  const b = parse(z.object({ answer: str(8000), index: z.number().int().nonnegative() }), req.body);
  if (q.status !== 'active' || b.index !== q.attempts.length || q.questions.length !== b.index + 1) {
    fail(409, 'Question already evaluated or not available');
  }
  const question = q.questions[b.index];
  if (question.options?.length) {
    if (question.format === 'msq') {
      const parts = b.answer.split('|').map((x) => x.trim()).filter(Boolean);
      if (!parts.length || parts.some((p) => !question.options.includes(p))) fail(400, 'Invalid choice');
    } else if (!question.options.includes(b.answer)) {
      fail(400, 'Invalid choice');
    }
  }

  const result = await grade(question, b.answer);
  const hintsUsed = Math.min(2, Number(question.hintsUsed || 0));
  const record = {
    question: question.question,
    format: question.format,
    answer: b.answer,
    correctAnswer: question.answer,
    score: result.score,
    feedback: result.feedback,
    citations: question.citations,
    level: question.level,
    hints: hintsUsed,
    at: new Date(),
  };
  const next = q.adaptive ? nextDifficulty(q.level, result.score) : q.level;

  const updated = await withOptionalTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const upd = await Quiz.findOneAndUpdate(
      { _id: q.id, user: owner(req), [`attempts.${b.index}`]: { $exists: false }, status: 'active' },
      {
        $push: { attempts: record },
        $set: { level: next, status: b.index + 1 >= q.count ? 'complete' : 'active' },
      },
      { new: true, ...opts }
    );
    if (!upd) fail(409, 'Already evaluated');

    await Attempt.updateOne(
      { attemptKey: `${q.id}:${b.index}` },
      {
        $setOnInsert: {
          user: owner(req),
          documentId: q.documentId,
          topicId: q.topicId,
          score: result.score,
          difficulty: question.level,
          hints: hintsUsed,
          at: record.at,
          origin: 'assessment',
        },
      },
      { upsert: true, ...opts }
    );

    const plan = await Plan.findOne({ user: owner(req) }, null, opts);
    if (plan) {
      const k = await knowledge(req, opts);
      const cfg = plan.settings;
      const tasks = makePlan(
        k.topics.filter((t) => !cfg.subject || t.subject === cfg.subject),
        cfg,
        Date.now(),
        plan.tasks.filter((t) => t.done).map((t) => t.toObject())
      );
      await Plan.updateOne({ _id: plan.id, user: owner(req) }, { $set: { tasks } }, opts);
    }
    return upd;
  });

  res.json(publicQuiz(updated));
});

api.post('/quizzes/:id/next', aiLimit, async (req, res) => {
  const q = await owned(Quiz, req);
  if (q.status !== 'active' || q.questions.length !== q.attempts.length) {
    fail(409, 'Answer current question first');
  }
  const next = await questionFor(req, q);
  const update = await Quiz.findOneAndUpdate(
    { _id: q.id, user: owner(req), [`questions.${q.questions.length}`]: { $exists: false }, status: 'active' },
    { $push: { questions: next } },
    { new: true }
  );
  if (!update) fail(409, 'Question already generated');
  res.json(publicQuiz(update));
});

// Mastery Heatmap, Insights & Weekly Reports
async function knowledge(req, opts = undefined) {
  const [docs, attempts] = await Promise.all([
    Document.find({ user: owner(req), status: 'ready' }, null, opts).select('name subject topics'),
    Attempt.find({ user: owner(req) }, null, opts).sort({ at: 1 }).lean(),
  ]);
  const topics = docs.flatMap((d) =>
    d.topics.map((t) => {
      const a = attempts.filter((x) => String(x.topicId) === t.id);
      return {
        id: t.id,
        documentId: d.id,
        name: t.name,
        chapter: t.chapter || '',
        subtopics: t.subtopics || [],
        prerequisites: t.prerequisites || [],
        subject: d.subject,
        page: t.page,
        ...mastery(a),
        history: a.map((x) => ({ at: x.at, score: x.score, difficulty: x.difficulty, hints: x.hints || 0 })),
      };
    })
  );
  return {
    topics,
    activity: attempts.map((a) => ({ at: a.at, topicId: a.topicId, score: a.score })),
  };
}

async function refreshPlan(req) {
  const plan = await Plan.findOne({ user: owner(req) });
  if (!plan) return;
  const k = await knowledge(req);
  const cfg = plan.settings;
  const tasks = makePlan(
    k.topics.filter((t) => !cfg.subject || t.subject === cfg.subject),
    cfg,
    Date.now(),
    plan.tasks.filter((t) => t.done).map((t) => t.toObject())
  );
  await Plan.updateOne({ _id: plan.id, user: owner(req) }, { $set: { tasks } });
}

installAcademic(api, { owner, owned, aiLimit, refreshPlan });

api.get('/mastery', async (req, res) => res.json(await knowledge(req)));

api.post('/mastery/insights', aiLimit, async (req, res) => {
  const k = await knowledge(req);
  const summaryInput = k.topics.map((t) => ({
    name: t.name,
    subject: t.subject,
    score: t.score,
    accuracy: t.accuracy,
    attempts: t.count,
    confidence: t.confidence,
  }));
  if (!summaryInput.length) fail(400, 'Upload and index study material first.');
  res.json(await generateStudyInsights(summaryInput, req.user.preferences.language));
});

async function buildWeeklySummary(req) {
  const since = new Date(Date.now() - 7 * 86400000);
  const [k, plan] = await Promise.all([knowledge(req), Plan.findOne({ user: owner(req) }).lean()]);
  const recentAttempts = k.activity.filter((a) => new Date(a.at) >= since);
  const avgAccuracy = recentAttempts.length
    ? Math.round((100 * recentAttempts.reduce((s, a) => s + a.score, 0)) / recentAttempts.length)
    : null;
  const dueTopics = k.topics.filter((t) => t.due && new Date(t.due) <= new Date()).map((t) => t.name);
  const completedTasks = (plan?.tasks || []).filter((t) => t.done).length;
  return {
    windowDays: 7,
    attemptsCount: recentAttempts.length,
    averageAccuracy: avgAccuracy,
    assessedTopics: k.topics.filter((t) => t.score !== null).length,
    totalTopics: k.topics.length,
    dueRevisions: dueTopics,
    completedPlanTasks: completedTasks,
  };
}

api.get('/reports/weekly', async (req, res) => {
  res.json(await buildWeeklySummary(req));
});

api.post('/reports/weekly/send', async (req, res) => {
  const summary = await buildWeeklySummary(req);
  const text = `DoubtSetu Weekly Learning Summary\n\nAttempts (7d): ${summary.attemptsCount}\nAverage accuracy: ${summary.averageAccuracy ?? '—'}%\nAssessed topics: ${summary.assessedTopics}/${summary.totalTopics}\nDue revisions: ${summary.dueRevisions.join(', ') || 'None'}\nCompleted tasks: ${summary.completedPlanTasks}`;
  await sendMail(req.user.email, 'Your DoubtSetu Weekly Learning Summary', text);
  res.json({ sent: true, summary });
});

// Study Planner
api.get('/plan', async (req, res) => res.json(await Plan.findOne({ user: owner(req) })));

api.post('/plan', async (req, res) => {
  const b = parse(
    z.object({
      minutes: z.number().int().min(15).max(180),
      goal: z.enum(['balanced', 'weak', 'exam']),
      days: z.number().int().min(1).max(30),
      examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      subject: z.string().max(100).optional(),
    }),
    req.body
  );
  const k = await knowledge(req);
  const old = await Plan.findOne({ user: owner(req) });
  const tasks = makePlan(
    k.topics.filter((t) => !b.subject || t.subject === b.subject),
    b,
    Date.now(),
    old?.tasks.filter((t) => t.done).map((t) => t.toObject()) || []
  );
  res.json(
    await Plan.findOneAndUpdate(
      { user: owner(req) },
      { $set: { settings: b, tasks } },
      { upsert: true, new: true }
    )
  );
});

api.post('/plan/reschedule-missed', async (req, res) => {
  const plan = await Plan.findOne({ user: owner(req) });
  if (!plan) fail(404, 'No active plan found');
  const todayStr = new Date().toISOString().slice(0, 10);
  const missed = plan.tasks.filter((t) => !t.done && t.date < todayStr);
  if (!missed.length) return res.json(plan);

  const budget = plan.settings?.minutes || 45;
  const horizon = plan.settings?.days || 7;
  const dates = Array.from({ length: horizon }, (_, i) =>
    new Date(Date.now() + i * 86400000).toISOString().slice(0, 10)
  ).filter((d) => !plan.settings?.examDate || d <= plan.settings.examDate);

  for (const task of missed) {
    for (const d of dates) {
      const used = plan.tasks.filter((x) => x.date === d).reduce((s, x) => s + x.minutes, 0);
      if (used + task.minutes <= budget) {
        task.date = d;
        break;
      }
    }
  }
  plan.tasks.sort((a, b) => a.date.localeCompare(b.date));
  await plan.save();
  res.json(plan);
});

api.patch('/plan/tasks/:id', async (req, res) => {
  const plan = await Plan.findOne({ user: owner(req) });
  const t = plan?.tasks.id(id(req.params.id));
  if (!t) fail(404, 'Task not found');
  const b = parse(
    z.object({
      done: z.boolean().optional(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }),
    req.body
  );
  if (b.date && b.date !== t.date) {
    if (t.done) fail(400, 'Completed task cannot be moved');
    if (plan.tasks.filter((x) => x.date === b.date).reduce((s, x) => s + x.minutes, 0) + t.minutes > plan.settings.minutes) {
      fail(400, 'Daily study budget exceeded');
    }
    if (plan.settings.examDate && b.date > plan.settings.examDate) {
      fail(400, 'Date exceeds exam deadline');
    }
  }
  Object.assign(t, b);
  await plan.save();
  res.json(plan);
});

// Dashboard, Data Export & Account Deletion
api.get('/dashboard', async (req, res) => {
  const [docs, k, plan, chats] = await Promise.all([
    Document.find({ user: owner(req) }).select('name subject status topics').sort({ updatedAt: -1 }),
    knowledge(req),
    Plan.findOne({ user: owner(req) }),
    Chat.find({ user: owner(req) }).select('title updatedAt').sort({ updatedAt: -1 }).limit(1),
  ]);
  res.json({
    docs,
    topics: k.topics,
    activity: k.activity,
    plan,
    lastChat: chats[0] || null,
  });
});

api.get('/export', async (req, res) => {
  const filter = { user: owner(req) };
  res.json({
    profile: publicUser(req.user),
    documents: await Document.find(filter).select('-hash -fileId'),
    chats: await Chat.find(filter),
    savedExplanations: await SavedExplanation.find(filter),
    resources: await Resource.find(filter),
    exams: (await Exam.find(filter)).map((e) => ({
      id: e.id,
      title: e.title,
      status: e.status,
      answers: e.answers,
      results: e.status === 'complete' ? e.results : [],
    })),
    quizzes: (await Quiz.find(filter)).map(publicQuiz),
    attempts: await Attempt.find(filter),
    plan: await Plan.findOne(filter),
  });
});

api.delete('/account', authLimit, async (req, res) => {
  const b = parse(z.object({ password: z.string().max(72), confirm: z.literal('DELETE') }), req.body);
  await reauth(req, b.password);
  const docs = await Document.find({ user: owner(req) });
  if (docs.some((d) => ['extracting', 'analyzing', 'indexing'].includes(d.status) && Date.now() - +d.updatedAt < 900000)) {
    fail(409, 'Wait for active document processing to finish');
  }
  if (req.user.avatarFileId) {
    await avatarBucket().delete(req.user.avatarFileId).catch(() => {});
  }
  for (const d of docs) await removeDoc(d);
  for (const M of [Chunk, Chat, SavedExplanation, Resource, Exam, Quiz, Attempt, Plan, Session, Token]) {
    await M.deleteMany({ user: owner(req) });
  }
  await User.deleteOne({ _id: owner(req) });
  clear(res);
  res.json({ ok: true });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found' }));

if (prod) {
  app.use(express.static(path.join(root, 'dist')));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(root, 'dist/index.html')));
}

app.use((e, _req, res, next) => {
  if (res.headersSent) return next(e);
  const status =
    e.status ||
    (e instanceof z.ZodError ? 400 : e.code === 11000 ? 409 : e instanceof multer.MulterError ? 400 : 500);
  if (status >= 500) console.error(e.name, e.message);
  res.status(status).json({
    error:
      e instanceof z.ZodError
        ? e.issues.map((x) => x.path.join('.') + ': ' + x.message).join('; ')
        : e.code === 11000
          ? 'Resource already exists'
          : status === 500
            ? 'Unexpected server error'
            : e.message,
  });
});

async function reconcileLegacyIndexes() {
  const checks = [
    [Session, 'hash_1'],
    [Token, 'hash_1'],
    [Document, 'user_1_hash_1'],
    [Attempt, 'attemptKey_1'],
    [Plan, 'user_1'],
  ];
  for (const [Model, idxName] of checks) {
    try {
      const existing = await Model.collection.indexes();
      const hit = existing.find((x) => x.name === idxName);
      if (hit && !hit.partialFilterExpression) {
        await Model.collection.dropIndex(idxName);
      }
    } catch {
      // Collection may not exist yet or index already absent
    }
  }
}

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
await reconcileLegacyIndexes();
await Promise.all(
  [User, Session, Token, Document, Chunk, Chat, SavedExplanation, Resource, Exam, Quiz, Attempt, Plan].map((m) =>
    m.init()
  )
);

const server = app.listen(Number(process.env.PORT || 4000), () => {
  console.log('DoubtSetu API listening on port', process.env.PORT || 4000);
});
server.requestTimeout = 300000;
process.on('SIGTERM', () => server.close(() => mongoose.disconnect()));
