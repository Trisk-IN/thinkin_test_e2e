import { expect, type Locator, type Page } from '@playwright/test'

export class RecoveryPage {
  readonly page: Page
  readonly login: Locator
  readonly newPassword: Locator
  readonly confirmPassword: Locator
  readonly submit: Locator

  constructor(page: Page) {
    this.page = page
    this.login = page.getByLabel(/^login$/i)
    this.newPassword = page.getByRole('textbox', { name: /nova senha|new password/i })
    this.confirmPassword = page.getByRole('textbox', { name: /confirmar senha|confirm password/i })
    this.submit = page.getByRole('button', { name: /continuar|continue|redefinir senha|reset password/i })
  }

  async open() {
    await this.page.goto('/esqueci-senha')
  }

  async expectVisible() {
    await expect(this.page).toHaveURL(/\/esqueci-senha$/)
    await expect(this.page.getByRole('heading', { name: /recuperar senha|recover password/i })).toBeVisible()
    await expect(this.login).toBeVisible()
    await expect(this.page.getByRole('button', { name: /continuar|continue/i })).toBeVisible()
  }
}
