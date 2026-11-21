import { describe, it, expect } from "vitest";
import mongoose from "mongoose";
import { Document } from "../src/models/Document.js";
import { User } from "../src/models/User.js";

describe("Zero-Trust Tenant Isolation Plugin Suite", () => {
  it("should reject queries executed without a userId filter", async () => {
    let thrownError = null;
    try {
      // Querying without userId filter must throw
      await Document.find({});
    } catch (error) {
      thrownError = error;
    }

    expect(thrownError).toBeDefined();
    expect(thrownError.code).toBe("TENANT_ISOLATION_VIOLATION");
    expect(thrownError.message).toContain("without mandatory 'userId' filter");
  });

  it("should permit queries executed with a valid userId filter", async () => {
    const dummyUserId = new mongoose.Types.ObjectId();
    
    // Querying with explicit userId must succeed
    const docs = await Document.find({ userId: dummyUserId });
    expect(Array.isArray(docs)).toBe(true);
    expect(docs.length).toBe(0);
  });

  it("should allow explicit system bypass with { bypassTenant: true }", async () => {
    // Explicit bypass option for background workers/admin scripts
    const docs = await Document.find({}, null, { bypassTenant: true });
    expect(Array.isArray(docs)).toBe(true);
    expect(docs.length).toBe(0);
  });
});
