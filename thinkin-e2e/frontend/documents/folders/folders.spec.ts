import { test, expect, type APIRequestContext } from '@playwright/test'

const apiBaseUrl = process.env.API_BASE_URL?.replace(/\/+$/, '')
const apiLogin = process.env.E2E_LOGIN
const apiPassword = process.env.E2E_PASSWORD

test.describe('módulo documents - folders pela API real', () => {
  async function authenticate(request: APIRequestContext) {
    const response = await request.post(`${apiBaseUrl}/auth/login`, {
      data: { login: apiLogin, password: apiPassword },
    })

    expect(response.status()).toBe(200)
  }

  async function createFolder(request: APIRequestContext, suffix: string) {
    const response = await request.post(`${apiBaseUrl}/documents/folders`, {
      data: {
        name: `E2E Folder ${suffix}`,
        description: 'Pasta criada pelo teste automatizado',
        parentId: null,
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

  async function deleteFolder(request: APIRequestContext, id: string) {
    const response = await request.delete(`${apiBaseUrl}/documents/folders/${id}`)
    expect([200, 404]).toContain(response.status())
  }

  test.beforeEach(() => {
    test.skip(
      !apiBaseUrl || !apiLogin || !apiPassword,
      'Defina API_BASE_URL, E2E_LOGIN e E2E_PASSWORD no .env',
    )
  })

  test('cria uma pasta pela API', async ({ request }) => {
    await authenticate(request)
    const created = await createFolder(request, `${Date.now()}-create`)

    try {
      expect(created.name).toMatch(/^E2E Folder /)
    } finally {
      await deleteFolder(request, created.id)
    }
  })

  test('lista pastas com busca e paginação', async ({ request }) => {
    await authenticate(request)
    const created = await createFolder(request, `${Date.now()}-list`)

    try {
      const response = await request.post(`${apiBaseUrl}/documents/folders/paginated`, {
        data: { page: 1, limit: 20, search: created.name },
      })

      expect(response.status()).toBe(200)
      const body = await response.json()
      expect(body.data.pagination).toMatchObject({ page: 1, limit: 20 })
      expect(body.data.data).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: created.id, name: created.name }),
      ]))
    } finally {
      await deleteFolder(request, created.id)
    }
  })

  test('consulta os detalhes de uma pasta pela API', async ({ request }) => {
    await authenticate(request)
    const created = await createFolder(request, `${Date.now()}-detail`)

    try {
      const response = await request.get(`${apiBaseUrl}/documents/folders/${created.id}`)

      expect(response.status()).toBe(200)
      expect((await response.json()).data).toMatchObject({
        id: created.id,
        name: created.name,
      })
    } finally {
      await deleteFolder(request, created.id)
    }
  })

  test('atualiza uma pasta pela API', async ({ request }) => {
    await authenticate(request)
    const created = await createFolder(request, `${Date.now()}-update`)

    try {
      const response = await request.put(`${apiBaseUrl}/documents/folders/${created.id}`, {
        data: {
          name: `${created.name} updated`,
          description: 'Descrição atualizada pelo teste',
        },
      })

      expect(response.status()).toBe(200)
      expect((await response.json()).data).toMatchObject({
        id: created.id,
        name: `${created.name} updated`,
        description: 'Descrição atualizada pelo teste',
      })
    } finally {
      await deleteFolder(request, created.id)
    }
  })

  test('exclui uma pasta pela API', async ({ request }) => {
    await authenticate(request)
    const created = await createFolder(request, `${Date.now()}-delete`)

    const response = await request.delete(`${apiBaseUrl}/documents/folders/${created.id}`)
    expect(response.status()).toBe(200)

    const detailResponse = await request.get(`${apiBaseUrl}/documents/folders/${created.id}`)
    expect(detailResponse.status()).toBe(404)
  })
})
