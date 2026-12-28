import { expect, type Locator, type Page } from '@playwright/test'

export class LoginPage {
  readonly page: Page
  readonly email: Locator
  readonly password: Locator
  readonly submit: Locator

  constructor(page: Page) {
    this.page = page
    this.email = page.getByLabel(/e-?mail/i)
    this.password = page.getByRole('textbox', { name: /senha|password/i })
    this.submit = page.getByRole('button', { name: /acessar conta|access account/i })
  }

  async open() {
    await this.page.goto('/login')
  }

  async expectVisible() {
    await expect(this.page).toHaveURL(/\/login$/)
    await expect(this.page.getByRole('heading', { name: /entrar no sistema|sign in/i })).toBeVisible()
    await expect(this.email).toBeVisible()
    await expect(this.password).toBeVisible()
    await expect(this.submit).toBeVisible()
  }
}
