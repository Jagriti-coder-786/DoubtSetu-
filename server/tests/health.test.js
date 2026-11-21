import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";

describe("GET /api/health", () => {
  it("should return HTTP 200 with service health status", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("HEALTHY");
    expect(res.body.data.service).toBe("doubtsetu-backend");
    expect(res.body.data.database).toBeDefined();
    expect(res.body.meta.timestamp).toBeDefined();
  });
});
