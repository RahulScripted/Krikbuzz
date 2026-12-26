import { defineConfig } from '@playwright/test';

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:8080';
const clientUrl = process.env.CLIENT_URL ?? 'http://127.0.0.1:5174';

export default defineConfig({
  testDir: './',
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
    // Feature-based test suites
    { name: 'auth', testMatch: '**/auth/**/*.spec.ts', use: { baseURL: apiUrl } },
    { name: 'live-feed', testMatch: '**/live-feed/**/*.spec.ts', use: { baseURL: apiUrl } },
    { name: 'predictions', testMatch: '**/predictions/**/*.spec.ts', use: { baseURL: apiUrl } },
    { name: 'tournament', testMatch: '**/tournament/**/*.spec.ts', use: { baseURL: clientUrl } },
    { name: 'chat', testMatch: '**/chat/**/*.spec.ts', use: { baseURL: apiUrl } },
    { name: 'ai', testMatch: '**/ai/**/*.spec.ts', use: { baseURL: apiUrl } },
    { name: 'admin', testMatch: '**/admin/**/*.spec.ts', use: { baseURL: apiUrl } },
    { name: 'ui', testMatch: '**/ui/**/*.spec.ts', use: { baseURL: clientUrl } },
    // Legacy combined suites preserved for compatibility
    { name: 'backend', testMatch: '**/backend/**/*.spec.ts', use: { baseURL: apiUrl } },
    { name: 'uat', testMatch: '**/uat/**/*.spec.ts', use: { baseURL: clientUrl } },
  ],
  webServer: {
    command: 'npm --prefix ../client run dev -- --host 127.0.0.1 --port 5174 --strictPort --bypass-lock',
    url: clientUrl,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
