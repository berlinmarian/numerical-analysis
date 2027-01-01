import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:5081";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.pw.ts",
  workers: 1,
  use: { baseURL, screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 900 } } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 } } },
    { name: "phone", use: { viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    command:
      "dotnet ../backend/Api/bin/Release/net10.0/Api.dll --urls " + baseURL,
    url: baseURL + "/health",
  },
});
