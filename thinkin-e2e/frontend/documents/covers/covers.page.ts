import { expect, type Locator, type Page } from '@playwright/test'

export class CoversPage {
  readonly page: Page
  readonly addButton: Locator
  readonly title: Locator
  readonly text: Locator
  readonly saveButton: Locator

  constructor(page: Page) {
    this.page = page
    this.addButton = page.getByRole('button', { name: /nova capa|new cover/i })
    this.title = page.getByLabel(/título|title/i)
    this.text = page.getByRole('textbox', { name: /^texto/i })
    this.saveButton = page.getByRole('button', { name: /salvar|save/i })
  }

  async open() {
    await this.page.goto('/documents/covers')
  }

  async expectLoaded() {
    await expect(this.page).toHaveURL(/\/documents\/covers$/)
    await expect(this.addButton).toBeVisible()
  }

  async openCreateModal() {
    await this.addButton.click()
    await expect(this.page.getByRole('heading', { name: /nova capa|new cover/i })).toBeVisible()
  }
}
