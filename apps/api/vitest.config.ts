import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./test/loopback-fetch.ts"],
  },
});
