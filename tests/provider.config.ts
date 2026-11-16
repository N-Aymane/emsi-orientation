import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './provider',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: 'http://localhost:3002',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: {
    command: 'node scripts/test-provider.mjs',
    cwd: process.cwd(),
    url: 'http://localhost:3002',
    reuseExistingServer: false,
    timeout: 120000,
  },
});
