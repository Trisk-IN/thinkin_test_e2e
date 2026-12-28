import { test, expect, type APIRequestContext } from '@playwright/test'
import { LoginPage } from '../../(auth)/login/login.page'
import { MyPage } from './my.page'

const apiBaseUrl = process.env.API_BASE_URL?.replace(/\/+$/, '')
const apiLogin = process.env.E2E_LOGIN
const apiPassword = process.env.E2E_PASSWORD

type MyDocument = {
  id: string
  isFavorite?: boolean
}

async function authenticate(page: import('@playwright/test').Page) {
  const login = new LoginPage(page)

  await login.open()
  await page.getByRole('tab', { name: /^login$/i }).click()
  await page.getByLabel(/^login$/i).fill(apiLogin!)
  await login.password.fill(apiPassword!)
  await login.submit.click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'))
}

test.describe('módulo documents - my', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!apiLogin || !apiPassword, 'Defina E2E_LOGIN e E2E_PASSWORD no .env')
    await authenticate(page)
  })

  test('abre meus documentos', async ({ page }) => {
    const my = new MyPage(page)

    await my.open()
    await my.expectLoaded()
  })

  test('alterna para a aba de favoritos', async ({ page }) => {
    const my = new MyPage(page)

    await my.open()
    await my.expectLoaded()
    await page.getByRole('tab', { name: /favoritos|favorites/i }).click()
    await expect(page.getByRole('tab', { name: /favoritos|favorites/i })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
})

test.describe('módulo documents - my pela API real', () => {
  async function authenticate(request: APIRequestContext) {
    const response = await request.post(`${apiBaseUrl}/auth/login`, {
      data: { login: apiLogin, password: apiPassword },
    })

    expect(response.status()).toBe(200)
  }

  async function listDocuments(request: APIRequestContext) {
    const response = await request.post(`${apiBaseUrl}/documents/my/paginated`, {
      data: { page: 1, limit: 20 },
    })

    expect(response.status()).toBe(200)
    return response.json() as Promise<{
      data: { data: MyDocument[]; pagination: Record<string, number> }
    }>
  }

  test.beforeEach(() => {
    test.skip(
      !apiBaseUrl || !apiLogin || !apiPassword,
      'Defina API_BASE_URL, E2E_LOGIN e E2E_PASSWORD no .env',
    )
  })

  test('lista meus documentos com paginação', async ({ request }) => {
    await authenticate(request)
    const body = await listDocuments(request)

    expect(body.data.data).toEqual(expect.any(Array))
    expect(body.data.pagination).toMatchObject({ page: 1, limit: 20 })
  })

  test('consulta um documento da área meus documentos', async ({ request }) => {
    await authenticate(request)
    const body = await listDocuments(request)
    const document = body.data.data[0]

    expect(document, 'Nenhum documento publicado está disponível para o usuário QA').toBeTruthy()

    const response = await request.get(`${apiBaseUrl}/documents/my/${document.id}`)
    expect(response.status()).toBe(200)
    expect((await response.json()).data).toMatchObject({ id: document.id })
  })

  test('favorita e desfavorita um documento, restaurando o estado original', async ({ request }) => {
    await authenticate(request)
    const body = await listDocuments(request)
    const document = body.data.data[0]

    expect(document, 'Nenhum documento publicado está disponível para o usuário QA').toBeTruthy()

    const wasFavorite = Boolean(document.isFavorite)
    const favoriteResponse = await request.post(
      `${apiBaseUrl}/documents/my/${document.id}/favorite`,
    )
    expect(favoriteResponse.status()).toBe(200)

    try {
      const favoriteList = await listDocuments(request)
      const updated = favoriteList.data.data.find((item) => item.id === document.id)
      expect(updated?.isFavorite).toBe(true)
    } finally {
      if (!wasFavorite) {
        const unfavoriteResponse = await request.delete(
          `${apiBaseUrl}/documents/my/${document.id}/favorite`,
        )
        expect(unfavoriteResponse.status()).toBe(200)
      }
    }
  })
})
