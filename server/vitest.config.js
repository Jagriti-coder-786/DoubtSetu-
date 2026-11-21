import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    setupFiles: ["./tests/setup.js"],
    fileParallelism: false, // Run test files sequentially to avoid in-memory DB lock collisions
    testTimeout: 60000,
    hookTimeout: 60000
  }
});
