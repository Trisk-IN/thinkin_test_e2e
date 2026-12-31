import { type Page } from '@playwright/test'
import { LoginPage } from '../(auth)/login/login.page'

export async function authenticate(page: Page): Promise<void> {
  const loginValue = process.env.E2E_LOGIN
  const password = process.env.E2E_PASSWORD

  if (!loginValue || !password) {
    throw new Error(
      'Configure E2E_LOGIN e E2E_PASSWORD no ambiente de QA'
    )
  }

  const login = new LoginPage(page)

  await login.open()

  await page.getByRole('tab', { name: /^login$/i })
    .click({ timeout: 15_000 })

  await page.getByLabel(/^login$/i).fill(loginValue)
  await login.password.fill(password)
  await login.submit.click({ timeout: 15_000 })

  await page.waitForURL(
    url => !url.pathname.endsWith('/login'),
    { timeout: 90_000 }
  )
}