import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { User } from "../src/models/User.js";
import { RefreshToken } from "../src/models/RefreshToken.js";

describe("Authentication & Token Lifecycle Suite", () => {
  const testUser = {
    email: "aarav.patel@doubtsetu.com",
    password: "StrongPassword123!",
    fullName: "Aarav Patel",
    targetExam: "JEE Advanced 2027"
  };

  it("should register a new student user and return JWT access token + set cookie", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send(testUser);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(testUser.email);
    expect(res.body.data.user.role).toBe("STUDENT");
    expect(res.body.data.user.planTier).toBe("FREE");
    expect(res.body.data.accessToken).toBeDefined();

    // Verify password is not exposed
    expect(res.body.data.user.passwordHash).toBeUndefined();

    // Verify HttpOnly cookie
    const cookies = res.headers["set-cookie"];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toContain("refreshToken=");
    expect(cookies[0]).toContain("HttpOnly");

    // Verify database record
    const dbUser = await User.findOne({ email: testUser.email });
    expect(dbUser).toBeDefined();
    expect(dbUser.passwordHash).not.toBe(testUser.password); // Bcrypt hashed
  });

  it("should reject registration with duplicate email", async () => {
    await request(app).post("/api/auth/register").send(testUser);

    const duplicateRes = await request(app)
      .post("/api/auth/register")
      .send(testUser);

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.success).toBe(false);
    expect(duplicateRes.body.error.code).toBe("EMAIL_ALREADY_EXISTS");
  });

  it("should login registered user with valid credentials", async () => {
    await request(app).post("/api/auth/register").send(testUser);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: testUser.email, password: testUser.password });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeDefined();
    expect(loginRes.body.data.user.email).toBe(testUser.email);
  });

  it("should reject login with invalid password", async () => {
    await request(app).post("/api/auth/register").send(testUser);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: testUser.email, password: "WrongPassword999!" });

    expect(loginRes.status).toBe(401);
    expect(loginRes.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("should perform sliding refresh token rotation and revoke old token", async () => {
    const regRes = await request(app).post("/api/auth/register").send(testUser);
    const initialCookie = regRes.headers["set-cookie"][0];

    // Request new tokens using refresh cookie
    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", initialCookie);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeDefined();
    const newCookie = refreshRes.headers["set-cookie"][0];
    expect(newCookie).toBeDefined();
    expect(newCookie).not.toBe(initialCookie);

    // Verify old token is marked revoked in DB
    const oldTokens = await RefreshToken.find({ isRevoked: true });
    expect(oldTokens.length).toBe(1);
  });

  it("should detect token replay breach and revoke entire token family", async () => {
    const regRes = await request(app).post("/api/auth/register").send(testUser);
    const initialCookie = regRes.headers["set-cookie"][0];

    // First rotation (valid)
    await request(app).post("/api/auth/refresh").set("Cookie", initialCookie);

    // Adversary re-submits initialCookie (Replay Attack)
    const breachRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", initialCookie);

    expect(breachRes.status).toBe(401);
    expect(breachRes.body.error.code).toBe("SESSION_BREACH");

    // Assert ALL refresh tokens for this user were wiped
    const remainingTokens = await RefreshToken.countDocuments();
    expect(remainingTokens).toBe(0);
  });

  it("should access protected route /api/auth/me with valid Bearer token", async () => {
    const regRes = await request(app).post("/api/auth/register").send(testUser);
    const accessToken = regRes.body.data.accessToken;

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(testUser.email);
  });

  it("should reject /api/auth/me without Authorization header", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("NO_TOKEN");
  });
});
