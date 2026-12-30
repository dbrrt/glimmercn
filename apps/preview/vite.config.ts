import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@glimmercn\/primitives\/(.*)$/,
        replacement: path.resolve(__dirname, "../../packages/primitives/src/$1/index.ts")
      },
      {
        find: "@glimmercn/primitives",
        replacement: path.resolve(__dirname, "../../packages/primitives/src/index.ts")
      },
      {
        find: "@glimmercn/digest/fixtures",
        replacement: path.resolve(__dirname, "../../packages/digest/src/fixtures.ts")
      },
      {
        find: "@glimmercn/digest",
        replacement: path.resolve(__dirname, "../../packages/digest/src/index.ts")
      },
      {
        find: "@glimmercn/react",
        replacement: path.resolve(__dirname, "../../packages/react/src/index.ts")
      },
      {
        find: "@glimmercn/cli",
        replacement: path.resolve(__dirname, "../../packages/cli/src/index.ts")
      }
    ]
  },
  server: {
    port: 5173
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-dom/client", "react-dom/server"]
        }
      }
    }
  }
});
