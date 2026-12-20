import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:5173",
    launchOptions: { executablePath: process.env.CHROMIUM },
  },
});
