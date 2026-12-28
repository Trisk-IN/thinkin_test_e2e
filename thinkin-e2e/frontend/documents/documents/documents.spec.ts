import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { LoginPage } from '../../(auth)/login/login.page'
import { DocumentsPage } from './documents.page'

const e2eLogin = process.env.E2E_LOGIN
const e2ePassword = process.env.E2E_PASSWORD

async function authenticate(page: Page) {
  const login = new LoginPage(page)

  await login.open()
  await page.getByRole('tab', { name: /^login$/i }).click()
  await page.getByLabel(/^login$/i).fill(e2eLogin!)
  await login.password.fill(e2ePassword!)
  await login.submit.click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'))
}

test.describe('módulo documents', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!e2eLogin || !e2ePassword, 'Defina E2E_LOGIN e E2E_PASSWORD no .env')
    await authenticate(page)
  })

  test('abre a gestão de documentos', async ({ page }) => {
    const documents = new DocumentsPage(page)

    await documents.open()
    await documents.expectLoaded()
  })

  test('abre a criação de pasta', async ({ page }) => {
    const documents = new DocumentsPage(page)

    await documents.open()
    await documents.newFolder.click()

    await expect(page.getByRole('heading', { name: /criar pasta|create folder/i })).toBeVisible()
    await expect(page.getByPlaceholder(/ex\.: políticas|e\.g\.: policies/i)).toBeVisible()
    await expect(page.getByPlaceholder(/resumo opcional|optional summary/i)).toBeVisible()
  })

  test('valida nome de pasta vazio sem chamar a API', async ({ page }) => {
    const documents = new DocumentsPage(page)
    let createRequests = 0

    page.on('request', (request) => {
      if (request.method() === 'POST' && /\/documents\/folders(?:\?|$)/.test(request.url())) {
        createRequests += 1
      }
    })

    await documents.open()
    await documents.newFolder.click()
    await page.getByRole('button', { name: /criar|create/i }).click()

    await expect(page.getByText(/nome da pasta é obrigatório|folder name is required/i)).toBeVisible()
    expect(createRequests).toBe(0)
  })
})

test.describe('módulo documents pela API real', () => {
  const apiBaseUrl = process.env.API_BASE_URL?.replace(/\/+$/, '')
  const apiLogin = process.env.E2E_LOGIN
  const apiPassword = process.env.E2E_PASSWORD

  async function authenticate(request: APIRequestContext) {
    const response = await request.post(`${apiBaseUrl}/auth/login`, {
      data: { login: apiLogin, password: apiPassword },
    })
    expect(response.status()).toBe(200)
  }

  test.beforeEach(() => {
    test.skip(
      !apiBaseUrl || !apiLogin || !apiPassword,
      'Defina API_BASE_URL, E2E_LOGIN e E2E_PASSWORD no .env',
    )
  })

  test('retorna erro ao alternar documento inexistente', async ({ request }) => {
    await authenticate(request)

    const response = await request.patch(
      `${apiBaseUrl}/documents/documents/00000000-0000-4000-8000-000000000001/toggle`,
    )

    expect(response.status()).toBe(400)
    expect((await response.json()).message).toMatch(/document not found|documento não encontrado/i)
  })

  test('alterna o ativo de um documento permitido e restaura o estado', async ({ request }) => {
    await authenticate(request)

    const listResponse = await request.post(`${apiBaseUrl}/documents/documents/paginated`, {
      data: { page: 1, limit: 50 },
    })
    expect(listResponse.status()).toBe(200)
    const listBody = await listResponse.json()
    const document = listBody.data.data.find((item: { canDelete?: boolean }) => item.canDelete)

    expect(document, 'Nenhum documento com permissão de gerente foi encontrado para o usuário QA').toBeTruthy()

    const before = Boolean(document.active)
    let toggled = false

    try {
      const toggleResponse = await request.patch(
        `${apiBaseUrl}/documents/documents/${document.id}/toggle`,
      )
      expect(toggleResponse.status()).toBe(200)
      expect((await toggleResponse.json()).data.active).toBe(!before)
      toggled = true
    } finally {
      if (toggled) {
        const restoreResponse = await request.patch(
          `${apiBaseUrl}/documents/documents/${document.id}/toggle`,
        )
        expect(restoreResponse.status()).toBe(200)
      }
    }
  })
})
