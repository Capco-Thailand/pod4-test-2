import { defineConfig, devices } from '@playwright/test';

const webPort = 45173;
const baseURL = `http://127.0.0.1:${webPort}`;

export default defineConfig({
  testDir: './tests',
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run dev:web -- --port ${webPort}`,
    url: baseURL,
    env: { API_PORT: '43001' },
    reuseExistingServer: false,
  },
});
