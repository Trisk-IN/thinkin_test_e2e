import { expect, type Locator, type Page } from '@playwright/test'

export class SubjectsPage {
  readonly page: Page
  readonly title: Locator
  readonly search: Locator
  readonly newSubject: Locator
  readonly subjectName: Locator
  readonly save: Locator

  constructor(page: Page) {
    this.page = page
    this.title = page.getByRole('heading', { name: /assuntos|subjects/i })
    this.search = page.getByPlaceholder(/pesquisar assuntos|search subjects/i)
    this.newSubject = page.getByRole('button', { name: /novo assunto|new subject/i })
    this.subjectName = page.getByPlaceholder(/ex\.: políticas|e\.g\.: policies/i)
    this.save = page.getByRole('button', { name: /^salvar$|^save$/i })
  }

  async open() {
    await this.page.goto('/documents/subjects')
  }

  async expectLoaded() {
    await expect(this.page).toHaveURL(/\/documents\/subjects$/)
    await expect(this.title).toBeVisible()
    await expect(this.search).toBeVisible()
    await expect(this.newSubject).toBeVisible()
  }

  async openCreateModal() {
    // O drawer global do feed pode ficar fixado sobre a área de conteúdo.
    await this.newSubject.dispatchEvent('click')
    await expect(this.page.getByRole('heading', { name: /novo assunto|new subject/i })).toBeVisible()
  }
}
