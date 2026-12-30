import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@glimmercn\/primitives\/(.*)$/, replacement: path.resolve(__dirname, "packages/primitives/src/$1/index.ts") },
      { find: "@glimmercn/primitives", replacement: path.resolve(__dirname, "packages/primitives/src/index.ts") },
      { find: "@glimmercn/digest/fixtures", replacement: path.resolve(__dirname, "packages/digest/src/fixtures.ts") },
      { find: "@glimmercn/digest", replacement: path.resolve(__dirname, "packages/digest/src/index.ts") },
      { find: "@glimmercn/react", replacement: path.resolve(__dirname, "packages/react/src/index.ts") },
      { find: "@glimmercn/cli", replacement: path.resolve(__dirname, "packages/cli/src/index.ts") }
    ]
  },
  test: {
    environment: "jsdom",
    globals: false,
    include: ["packages/**/tests/**/*.test.{ts,tsx}"]
  }
});
