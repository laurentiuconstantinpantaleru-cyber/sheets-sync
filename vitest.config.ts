import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Integration tests share one MySQL test database: run files one at a time.
    fileParallelism: false,
  },
});
