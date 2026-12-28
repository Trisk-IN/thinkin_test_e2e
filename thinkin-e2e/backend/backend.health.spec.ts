import { test, expect } from '@playwright/test'

const apiBaseUrl = process.env.API_BASE_URL

test.describe('backend health checks', () => {
  test.beforeEach(() => {
    test.skip(!apiBaseUrl, 'Defina API_BASE_URL para executar os testes do backend')
  })

  for (const path of ['/health', '/live']) {
    test(`${path} retorna status ok`, async ({ request }) => {
      const response = await request.get(`${apiBaseUrl}${path}`)

      expect(response.status()).toBe(200)
      await expect(response).toBeOK()
      await expect(response.json()).resolves.toMatchObject({ status: 'ok' })
    })
  }

  test('/ready informa a saúde das dependências', async ({ request }) => {
    const response = await request.get(`${apiBaseUrl}/ready`)
    const body = await response.json()

    expect([200, 503]).toContain(response.status())
    expect(body).toEqual(expect.objectContaining({
      status: expect.stringMatching(/^(healthy|unhealthy)$/),
      checks: expect.objectContaining({
        postgres: expect.any(Object),
        redis: expect.any(Object),
        sqs: expect.any(Object),
      }),
    }))
  })
})
