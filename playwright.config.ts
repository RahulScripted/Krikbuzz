import { defineConfig } from '@playwright/test';

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:8080';

export default defineConfig({
  testDir: './test',
  fullyParallel: false,
  timeout: 20_000,
  expect: { timeout: 5_000 },
  reporter: [['list']],
  use: {
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'backend', testMatch: '**/backend/**/*.spec.ts', use: { baseURL: apiUrl } },
    { name: 'uat', testMatch: '**/uat/**/*.spec.ts', use: { baseURL: 'http://127.0.0.1:5174' } },
  ],
  webServer: {
    command: 'npm --prefix client run dev -- --host 127.0.0.1 --port 5174 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:5174',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
