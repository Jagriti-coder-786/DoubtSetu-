# DoubtSetu — Security Report

## 1. Authentication & Session Architecture

- **Password Storage**: `bcryptjs` with cost factor `12` (`server/index.js`). Constant-time dummy hash verification on unknown emails prevents user enumeration via timing side-channels.
- **Short-Lived Access Tokens**: `15m` HS256 JWT (`ds_access`) signed with `JWT_SECRET` (minimum 32 characters enforced at boot), verifying `issuer: 'doubtsetu'` and `audience: 'doubtsetu-web'`.
- **Rotating Refresh Tokens & Reuse Detection**:
  - `30d` opaque random refresh tokens (`ds_refresh`) stored as SHA-256 hashes in MongoDB `Session` (`path: '/api/auth'`, `httpOnly: true`, `sameSite: 'strict'`).
  - Each `POST /api/auth/refresh` rotates the token and pushes the prior hash into `Session.previousHashes` (capped to last 10).
  - If a previously rotated refresh token is replayed, the entire `Session` document is immediately deleted, cookies are cleared, and `401 Refresh token reuse detected — session revoked for security` is returned.
- **Session Revocation**: Users can inspect active user-agent sessions (`GET /api/sessions`), revoke individual devices (`DELETE /api/sessions/:id`), revoke all other sessions (`DELETE /api/sessions`), or automatically revoke all sessions upon password reset or email change.

## 2. Authorization & Data Isolation

- Every private API route sits behind `auth` middleware verifying both JWT signature and active `Session` record in MongoDB.
- Every resource lookup (`Document`, `Chunk`, `Chat`, `SavedExplanation`, `Quiz`, `Attempt`, `Plan`, `Session`) uses `owned(...)` or explicit `{ user: owner(req) }` query predicates, preventing IDOR across accounts.
- Raw PDF streaming (`GET /api/documents/:id/pdf`) and profile avatar retrieval (`GET /api/profile/avatar`) validate ownership before opening GridFS download streams.
- Duplicate document uploads per user are prevented via SHA-256 file hash index (`Document` partial unique index `{ user: 1, hash: 1 }`).

## 3. Input Validation, XSS, CSRF & Execution Safety

- **Schema Validation**: All request bodies and path IDs are validated with `zod` (`oid` 24-hex regex, bounded string lengths, enum checks, integer bounds).
- **HTTP Headers & Rate Limits**: `helmet` (with strict `script-src 'self'`, `worker-src 'self' blob:`, `img-src 'self' data: blob:` CSP in production), `x-powered-by` disabled, global `/api` limiter (`180 req/min`), strict `authLimit` (`45 req/15m`), and `aiLimit` (`15 req/min`).
- **Origin / CSRF Protection**: `SameSite=Strict` HttpOnly cookies paired with an `Origin` header check on all mutating `/api` requests (`POST`, `PATCH`, `DELETE`).
- **Prompt Injection & Untrusted AI Output Handling**:
  - Document excerpts and student inputs are wrapped in `<untrusted_data>` payloads and accompanied by strict system rules treating them strictly as data.
  - All Gemini responses are validated via strict `zod` schemas before reaching the database or UI; tutor citations are checked against retrieved chunk IDs (`validateCitations`).
  - Markdown/LaTeX renders via `react-markdown` + `remark-gfm` + `remark-math` + `rehype-katex` without executing arbitrary HTML/JS (`a` and `img` overridden cleanly).
  - Mermaid diagrams initialize with `securityLevel: 'strict'`.
- **Isolated Programming Sandbox (`server/sandbox.js`)**:
  - Evaluates JavaScript coding solutions inside `node:vm` with `Object.create(null)` context, `codeGeneration: { strings: false, wasm: false }`, `800ms` execution timeout per test case, and static blocklist rejecting `process`, `require`, `import`, `eval`, `Function`, `child_process`, `globalThis`, and `fetch`.

## 4. Credential & Migration Hygiene

- Secrets (`MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `SMTP_PASS`) reside exclusively in server-side `.env` (gitignored). Zero `VITE_*` variables expose secrets to the browser.
- Partial unique indexes (`partialFilterExpression`) protect existing MongoDB Atlas records during schema reconciliation without deleting legacy user data.
