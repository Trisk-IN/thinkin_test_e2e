import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config({ path: process.env.ENV_FILE || '.env' });

const frontendUrl = process.env.FRONTEND_URL;

if (!frontendUrl) {
  throw new Error(
    'FRONTEND_URL não foi definida. Crie um arquivo .env ou exporte FRONTEND_URL antes de executar os testes.',
  );
}

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './thinkin-e2e',

  // Tempo máximo de execução de cada teste
  timeout: 120_000,

  // Tempo máximo para validação dos elementos
  expect: {
    timeout: 90_000,
  },

  fullyParallel: true,

  forbidOnly: !!process.env.CI,

  retries: process.env.CI ? 2 : 0,

  workers: process.env.CI ? 1 : undefined,

  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never' }]]
    : 'html',

  use: {
    baseURL: frontendUrl,

    headless: true,

    // Tempo máximo para interações
    actionTimeout: 90_000,

    // Tempo máximo para navegação
    navigationTimeout: 90_000,

    screenshot: 'only-on-failure',

    video: 'retain-on-failure',

    trace: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome']
      },
    },
  ],
});
