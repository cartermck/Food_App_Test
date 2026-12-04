import { defineConfig, devices } from '@playwright/test';

/** Screen tests (task F6): the built site at phone width (390 px), using the sample data. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: {
    ...devices['iPhone 13'],
    baseURL: 'http://localhost:4173',
    trace: 'off',
    viewport: { width: 390, height: 844 },
  },
  // iPhone emulation defaults to WebKit; run it in Chromium at phone size.
  projects: [{ name: 'phone-390', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
