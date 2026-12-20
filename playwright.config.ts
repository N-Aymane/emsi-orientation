import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: 'http://localhost:3200',
    headless: true,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: {
    command: 'npm run dev -- --webpack --port 3200',
    env: {
      AI_API_KEY: '',
      AI_MODEL: '',
      NEXT_DIST_DIR: '.next-e2e',
      APP_URL: 'http://localhost:3200',
    },
    url: 'http://localhost:3200',
    reuseExistingServer: false,
    timeout: 120000,
  },
});
