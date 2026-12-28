import { defineConfig } from '@playwright/test';

const customPort = process.env.PLAYWRIGHT_PORT;
const port = customPort ? Number(customPort) : 4173;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid PLAYWRIGHT_PORT: "${customPort}"`);
}
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './tests',
  testMatch: ['**/smoke/**/*.spec.ts', '**/e2e/**/*.spec.ts'],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL,
    // Keep SW active so offline boot and share-target interception match the installed PWA.
    serviceWorkers: 'allow',
    trace: 'on-first-retry',
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${port} --strictPort`,
    url: baseURL,
    timeout: 120_000,
    // Never reuse another server when a caller requests an isolated port (e.g. parallel worktrees).
    reuseExistingServer: !process.env.CI && !customPort,
  },
  projects: [
    {
      name: 'pixel-11-pro',
      use: {
        browserName: 'chromium',
        viewport: { width: 411, height: 816 },
        deviceScaleFactor: 2.625,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'narrow-360',
      use: {
        browserName: 'chromium',
        viewport: { width: 360, height: 800 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
