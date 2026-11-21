import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { User } from "../src/models/User.js";
import { TokenService } from "../src/services/tokenService.js";

describe("Role-Based Access Control (RBAC) Suite", () => {
  it("should allow student to view personal profile but forbid admin user list", async () => {
    const student = await User.create({
      email: "student@doubtsetu.test",
      passwordHash: "hash123",
      fullName: "Student User",
      role: "STUDENT"
    });

    const studentToken = TokenService.generateAccessToken(student);

    // 1. Can view own profile
    const profileRes = await request(app)
      .get("/api/users/profile")
      .set("Authorization", `Bearer ${studentToken}`);

    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.user.email).toBe(student.email);

    // 2. Cannot access admin endpoint
    const adminRes = await request(app)
      .get("/api/users/admin/list")
      .set("Authorization", `Bearer ${studentToken}`);

    expect(adminRes.status).toBe(403);
    expect(adminRes.body.error.code).toBe("INSUFFICIENT_PERMISSIONS");
  });

  it("should allow admin to access /api/users/admin/list", async () => {
    const admin = await User.create({
      email: "admin@doubtsetu.test",
      passwordHash: "hash123",
      fullName: "Platform Admin",
      role: "ADMIN"
    });

    const adminToken = TokenService.generateAccessToken(admin);

    const adminRes = await request(app)
      .get("/api/users/admin/list")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.users).toBeDefined();
    expect(Array.isArray(adminRes.body.data.users)).toBe(true);
  });
});
