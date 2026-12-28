import { expect, type Locator, type Page } from '@playwright/test'

export class MyPage {
  readonly page: Page
  readonly title: Locator
  readonly search: Locator
  readonly tabs: Locator

  constructor(page: Page) {
    this.page = page
    this.title = page.getByRole('heading', { name: /meus documentos|my documents/i })
    this.search = page.getByPlaceholder(/pesquisar documentos|search documents/i)
    this.tabs = page.getByRole('tablist')
  }

  async open() {
    await this.page.goto('/documents/my')
  }

  async expectLoaded() {
    await expect(this.page).toHaveURL(/\/documents\/my$/)
    await expect(this.title).toBeVisible()
    await expect(this.search).toBeVisible()
    await expect(this.tabs).toBeVisible()
  }
}
