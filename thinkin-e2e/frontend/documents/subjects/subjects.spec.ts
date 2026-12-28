import { test, expect, type APIRequestContext } from '@playwright/test'
import { LoginPage } from '../../(auth)/login/login.page'
import { SubjectsPage } from './subjects.page'

const apiBaseUrl = process.env.API_BASE_URL?.replace(/\/+$/, '')
const apiLogin = process.env.E2E_LOGIN
const apiPassword = process.env.E2E_PASSWORD

async function authenticate(page: import('@playwright/test').Page) {
  const login = new LoginPage(page)

  await login.open()
  await page.getByRole('tab', { name: /^login$/i }).click()
  await page.getByLabel(/^login$/i).fill(apiLogin!)
  await login.password.fill(apiPassword!)
  await login.submit.click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'))
}

test.describe('módulo documents - subjects', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!apiLogin || !apiPassword, 'Defina E2E_LOGIN e E2E_PASSWORD no .env')
    await authenticate(page)
  })

  test('abre a tela de assuntos', async ({ page }) => {
    const subjects = new SubjectsPage(page)

    await subjects.open()
    await subjects.expectLoaded()
  })

  test('abre o modal de novo assunto', async ({ page }) => {
    const subjects = new SubjectsPage(page)

    await subjects.open()
    await subjects.openCreateModal()
    await expect(subjects.subjectName).toBeVisible()
    await expect(subjects.save).toBeVisible()
  })

  test('valida nome de assunto vazio sem chamar a API', async ({ page }) => {
    const subjects = new SubjectsPage(page)
    let createRequests = 0

    page.on('request', (request) => {
      if (request.method() === 'POST' && /\/documents\/subjects(?:\?|$)/.test(request.url())) {
        createRequests += 1
      }
    })

    await subjects.open()
    await subjects.openCreateModal()
    await subjects.save.click()

    await expect(page.getByText(/nome do assunto é obrigatório|subject name is required/i)).toBeVisible()
    expect(createRequests).toBe(0)
  })
})

test.describe('módulo documents - subjects pela API real', () => {
  async function authenticate(request: APIRequestContext) {
    const response = await request.post(`${apiBaseUrl}/auth/login`, {
      data: { login: apiLogin, password: apiPassword },
    })

    expect(response.status()).toBe(200)
  }

  async function createSubject(request: APIRequestContext, suffix: string) {
    const response = await request.post(`${apiBaseUrl}/documents/subjects`, {
      data: {
        name: `E2E Subject ${suffix}`,
        folderId: null,
        active: true,
        hideFromSearch: false,
      },
    })

    expect(response.status()).toBe(201)
    const body = await response.json()
    expect(body.data.id).toEqual(expect.any(String))

    return {
      id: body.data.id as string,
      name: body.data.name as string,
    }
  }

  async function deleteSubject(request: APIRequestContext, id: string) {
    const response = await request.delete(`${apiBaseUrl}/documents/subjects/${id}`)
    expect([200, 404]).toContain(response.status())
  }

  test.beforeEach(() => {
    test.skip(
      !apiBaseUrl || !apiLogin || !apiPassword,
      'Defina API_BASE_URL, E2E_LOGIN e E2E_PASSWORD no .env',
    )
  })

  test('cria um assunto pela API', async ({ request }) => {
    await authenticate(request)
    const created = await createSubject(request, `${Date.now()}-create`)

    try {
      expect(created.name).toMatch(/^E2E Subject /)
    } finally {
      await deleteSubject(request, created.id)
    }
  })

  test('lista assuntos e encontra o registro criado', async ({ request }) => {
    await authenticate(request)
    const created = await createSubject(request, `${Date.now()}-list`)

    try {
      const response = await request.get(`${apiBaseUrl}/documents/subjects`)

      expect(response.status()).toBe(200)
      const body = await response.json()
      expect(body.data).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: created.id, name: created.name }),
      ]))
    } finally {
      await deleteSubject(request, created.id)
    }
  })

  test('atualiza um assunto pela API', async ({ request }) => {
    await authenticate(request)
    const created = await createSubject(request, `${Date.now()}-update`)

    try {
      const response = await request.put(`${apiBaseUrl}/documents/subjects/${created.id}`, {
        data: { name: `${created.name} updated`, hideFromSearch: true },
      })

      expect(response.status()).toBe(200)
      expect((await response.json()).data).toMatchObject({
        id: created.id,
        name: `${created.name} updated`,
        hideFromSearch: true,
      })
    } finally {
      await deleteSubject(request, created.id)
    }
  })

  test('exclui um assunto pela API', async ({ request }) => {
    await authenticate(request)
    const created = await createSubject(request, `${Date.now()}-delete`)

    const response = await request.delete(`${apiBaseUrl}/documents/subjects/${created.id}`)
    expect(response.status()).toBe(200)

    const listResponse = await request.get(`${apiBaseUrl}/documents/subjects`)
    expect(listResponse.status()).toBe(200)
    expect((await listResponse.json()).data).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ id: created.id }),
    ]))
  })
})
