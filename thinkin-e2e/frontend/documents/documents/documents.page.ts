import { expect, type Locator, type Page } from '@playwright/test'

export class DocumentsPage {
  readonly page: Page
  readonly title: Locator
  readonly search: Locator
  readonly newFolder: Locator

  constructor(page: Page) {
    this.page = page
    this.title = page.getByRole('heading', { name: /gestão de documentos|document management/i })
    this.search = page.getByPlaceholder(/pesquisar pastas|search folders/i)
    this.newFolder = page.getByRole('button', { name: /nova pasta|new folder/i })
  }

  async open() {
    await this.page.goto('/documents')
  }

  async expectLoaded() {
    await expect(this.page).toHaveURL(/\/documents$/)
    await expect(this.title).toBeVisible()
    await expect(this.search).toBeVisible()
    await expect(this.newFolder).toBeVisible()
  }
}
