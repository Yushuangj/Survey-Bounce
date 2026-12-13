import { defineConfig } from "vitest/config";

export default defineConfig({
  publicDir: false, // Original atlas is retained only for the legacy build script.
  test: {
    include: ["tests/core/**/*.test.ts"],
    environment: "node",
  },
});
