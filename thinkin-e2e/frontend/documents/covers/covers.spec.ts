import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import { LoginPage } from '../../(auth)/login/login.page'
import { CoversPage } from './covers.page'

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

test.describe('módulo documents - covers', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!e2eLogin || !e2ePassword, 'Defina E2E_LOGIN e E2E_PASSWORD no .env')
    await authenticate(page)
  })

  test('abre a tela de capas', async ({ page }) => {
    const covers = new CoversPage(page)

    await covers.open()
    await covers.expectLoaded()
  })

  test('abre o modal de nova capa', async ({ page }) => {
    const covers = new CoversPage(page)

    await covers.open()
    await covers.openCreateModal()

    await expect(covers.title).toBeVisible()
    await expect(covers.text).toBeVisible()
    await expect(page.getByRole('tab', { name: /sólida|solid/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /imagem|image/i })).toBeVisible()
  })

  test('não cria capa sem título', async ({ page }) => {
    const covers = new CoversPage(page)
    let createRequests = 0

    page.on('request', (request) => {
      if (request.method() === 'POST' && /\/documents\/covers\/create(?:\?|$)/.test(request.url())) {
        createRequests += 1
      }
    })

    await covers.open()
    await covers.openCreateModal()
    await covers.saveButton.click()

    await expect(page.getByText(/título é obrigatório|title is required/i)).toBeVisible()
    expect(createRequests).toBe(0)
  })
})

test.describe('módulo documents - covers pela API real', () => {
  const apiBaseUrl = process.env.API_BASE_URL?.replace(/\/+$/, '')
  const apiLogin = process.env.E2E_COVERS_LOGIN || process.env.E2E_LOGIN
  const apiPassword = process.env.E2E_COVERS_PASSWORD || process.env.E2E_PASSWORD

  async function authenticate(request: APIRequestContext) {
    const response = await request.post(`${apiBaseUrl}/auth/login`, {
      data: { login: apiLogin, password: apiPassword },
    })

    expect(response.status()).toBe(200)
  }

  async function createCover(request: APIRequestContext, suffix: string) {
    const response = await request.post(`${apiBaseUrl}/documents/covers/create`, {
      data: {
        title: `E2E Cover ${suffix}`,
        text: 'Capa criada pelo teste automatizado',
        imageKey: null,
        textColor: '#FFFFFF',
        backgroundColor: '#8B5CF6',
      },
    })

    expect(response.status()).toBe(201)
    const body = await response.json()
    expect(body.data.id).toEqual(expect.any(String))
    return { id: body.data.id as string, title: body.data.title as string }
  }

  async function deleteCover(request: APIRequestContext, id: string) {
    const response = await request.delete(`${apiBaseUrl}/documents/covers/${id}`)
    expect([200, 404]).toContain(response.status())
  }

  test.beforeEach(() => {
    test.skip(
      !apiBaseUrl || !apiLogin || !apiPassword,
      'Defina API_BASE_URL, E2E_LOGIN e E2E_PASSWORD no .env',
    )
  })

  test('cria uma capa pela API', async ({ request }) => {
    await authenticate(request)
    const created = await createCover(request, `${Date.now()}-create`)

    try {
      const response = await request.post(`${apiBaseUrl}/documents/covers/paginated`, {
        data: { page: 1, limit: 20, search: created.title },
      })
      expect(response.status()).toBe(200)
      const body = await response.json()
      expect(body.data.data).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: created.id, title: created.title }),
      ]))
    } finally {
      await deleteCover(request, created.id)
    }
  })

  test('atualiza somente os campos enviados', async ({ request }) => {
    await authenticate(request)
    const created = await createCover(request, `${Date.now()}-update`)

    try {
      const response = await request.put(`${apiBaseUrl}/documents/covers/${created.id}`, {
        data: { title: `${created.title} updated`, text: 'Texto atualizado' },
      })

      expect(response.status()).toBe(200)
      const body = await response.json()
      expect(body.data).toMatchObject({
        id: created.id,
        title: `${created.title} updated`,
        text: 'Texto atualizado',
      })
    } finally {
      await deleteCover(request, created.id)
    }
  })

  test('lista capas com busca e paginação', async ({ request }) => {
    await authenticate(request)
    const created = await createCover(request, `${Date.now()}-list`)

    try {
      const response = await request.post(`${apiBaseUrl}/documents/covers/paginated`, {
        data: { page: 1, limit: 2, search: created.title },
      })

      expect(response.status()).toBe(200)
      const body = await response.json()
      expect(body.data.pagination).toMatchObject({ page: 1, limit: 2 })
      expect(body.data.data).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: created.id }),
      ]))
    } finally {
      await deleteCover(request, created.id)
    }
  })

  test('exclui uma capa pela API', async ({ request }) => {
    await authenticate(request)
    const created = await createCover(request, `${Date.now()}-delete`)

    const response = await request.delete(`${apiBaseUrl}/documents/covers/${created.id}`)
    expect(response.status()).toBe(200)
  })
})
