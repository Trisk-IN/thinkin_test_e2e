import { defineConfig } from '@playwright/test';
import baseConfig from './playwright.config';

export default defineConfig({
  ...baseConfig,

  testDir: './scripts/discovery',

  testMatch: '**/*.discovery.spec.ts',

  timeout: 120_000,

  fullyParallel: false,

  workers: 1,

  retries: 0,

  outputDir: './test-results/discovery',

  reporter: [
    ['list'],
    ['json', {
      outputFile: 'discovery-results/report.json',
    }],
  ],

  use: {
    ...baseConfig.use,

    actionTimeout: 90_000,

    navigationTimeout: 90_000,

    screenshot: 'only-on-failure',

    video: 'off',

    trace: 'retain-on-failure',
  },
});