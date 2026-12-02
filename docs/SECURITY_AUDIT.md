# DoubtSetu — Security Audit

## 1. Security Controls Verified
- **Password Hashing:** Bcrypt with 12 salt rounds (`User.hashPassword`); plaintext passwords are never stored or returned.
- **JWT & Refresh Token Rotation:** 15-minute access tokens + HttpOnly, `SameSite=Strict` refresh token cookies scoped to `/api/auth`. Replay detection revokes the entire token family.
- **RBAC & Multi-Tenancy:** Role-based access control (`STUDENT` vs `ADMIN`) enforced via middleware; zero-trust tenant isolation verified (`TENANT_ISOLATION_VIOLATION` on missing `userId` filter).
- **Security Headers & CORS:** Helmet CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and strict origin whitelisting.
- **Input Validation:** Joi schemas validate all auth and API payloads, returning structured RFC 7807 error envelopes.
- **Secrets Management:** `GEMINI_API_KEY` and `MONGODB_URI` are kept strictly in server-side `.env` files and never exposed to the Vite frontend bundle.
- **Payments:** Razorpay remains in test/simulation mode (`RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` unset for live charges).
