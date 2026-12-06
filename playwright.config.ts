import { defineConfig } from '@playwright/test'

const API_PORT = 8100
const WEB_PORT = 5180

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  // CI also writes an HTML report, with the traces of failed tests, to playwright-report/ for the run to upload.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  // A guard against a hung test, not a speed check (speed.spec.ts does that). The dev server loads each
  // module on its own, about 230 requests a page, and on a busy machine a page load took 10 s, so a test
  // with two page loads ran past 30 s.
  timeout: 60_000,
  expect: { timeout: 5_000 },
  use: {
    channel: 'chrome',
    baseURL: `http://localhost:${WEB_PORT}`,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'app', testIgnore: /speed\.spec\.ts/ },
    { name: 'speed', testMatch: /speed\.spec\.ts/, dependencies: ['app'] },
  ],
  webServer: [
    {
      // Fresh sample data in the test database on every run.
      command: `uv run python -m backend.seed && uv run uvicorn backend.main:app --host 127.0.0.1 --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      env: { ...process.env, ACCOUNTABLE_DB: 'data/e2e.db' } as Record<string, string>,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // --bypass-lock: Vite 8 otherwise refuses to start while `npm run dev` runs for this project.
      command: `npm run dev -w frontend -- --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${WEB_PORT}`,
      env: { ...process.env, ACCOUNTABLE_API_PORT: String(API_PORT) } as Record<string, string>,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
