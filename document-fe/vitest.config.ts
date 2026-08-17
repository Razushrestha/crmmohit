import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup/vitest.setup.ts"],
    css: true,
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    env: {
      BACKEND_URL: "http://127.0.0.1:8000",
      SESSION_SECRET: "t".repeat(32),
      NEXT_PUBLIC_APP_NAME: "SmartDocs Portal",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
