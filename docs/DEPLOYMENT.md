# Deployment Guide (Single-Origin Production)

DoubtSetu uses `SameSite=Strict` HttpOnly access and refresh cookies, so production deployments should serve both the compiled React SPA (`dist/`) and Express API (`/api/*`) on the **same HTTPS origin**.

## 1. Environment Variables

Configure the following variables on your host (e.g., Render, Railway, Fly.io, or Docker):

```env
PORT=4000
NODE_ENV=production
APP_ORIGIN=https://your-domain.example
SECURE_COOKIES=true
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/doubtsetu?retryWrites=true&w=majority
JWT_SECRET=<64-byte-random-hex-secret>
GEMINI_API_KEY=<google-ai-studio-key>
GEMINI_MODEL=gemini-3.1-flash-lite
GEMINI_MODEL_EMBEDDING=gemini-embedding-001
GEMINI_EMBEDDING_DIMENSIONS=768
```

Optional SMTP variables (for email verification, email change, password recovery, and emailed weekly summaries):

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
MAIL_FROM=DoubtSetu <no-reply@your-domain.example>
```

## 2. Build & Start Commands

```bash
npm install
npm run build
npm start
```

Or via Docker using the included `Dockerfile`:

```bash
docker build -t doubtsetu .
docker run -p 4000:4000 --env-file .env doubtsetu
```

## 3. Reverse Proxy Notes

- Enable HTTPS termination at the host/reverse proxy (`APP_ORIGIN=https://...`).
- Ensure `trust proxy` matches your proxy topology (set to `1` when `NODE_ENV=production`).
- Disable response buffering for `/api/tutor` (`X-Accel-Buffering: no`) so SSE streaming progress events arrive in real time.
- Set request timeouts >= `120s` for large PDF OCR/indexing operations.
