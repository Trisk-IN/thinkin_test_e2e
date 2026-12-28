import { test, expect } from '@playwright/test'
import { RecoveryPage } from './recovery.page'

test.describe('módulo auth - reset de senha', () => {
  test('exibe a tela inicial de recuperação', async ({ page }) => {
    const recovery = new RecoveryPage(page)

    await recovery.open()
    await recovery.expectVisible()
  })

  test('valida login curto sem chamar a API', async ({ page }) => {
    const recovery = new RecoveryPage(page)
    const requests: string[] = []

    page.on('request', (request) => {
      if (/\/auth\/password-recovery\//.test(request.url())) requests.push(request.url())
    })

    await recovery.open()
    await recovery.login.fill('ab')
    await page.getByRole('button', { name: /continuar|continue/i }).click()

    const loginValidity = await recovery.login.evaluate((element) => {
      const input = element as HTMLInputElement
      return {
        valid: input.validity.valid,
        tooShort: input.validity.tooShort,
      }
    })

    expect(loginValidity.valid).toBe(false)
    expect(loginValidity.tooShort).toBe(true)
    expect(requests).toHaveLength(0)
  })

  test('avança para nova senha sem executar um reset real', async ({ page }) => {
    await page.route('**/auth/password-recovery/methods', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ methods: ['ADMINISTRATIVE'] }) })
    })
    await page.route('**/auth/password-recovery/administrative/start', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ resetToken: 'test-token', expiresIn: 900 }) })
    })

    const recovery = new RecoveryPage(page)
    await recovery.open()
    await recovery.login.fill('qa-user')
    await page.getByRole('button', { name: /continuar|continue/i }).click()

    await expect(page.getByRole('heading', { name: /crie uma nova senha|create a new password/i })).toBeVisible()
    await expect(recovery.newPassword).toBeVisible()
    await expect(recovery.confirmPassword).toBeVisible()
  })

  test('valida confirmação diferente sem chamar o reset', async ({ page }) => {
    await page.route('**/auth/password-recovery/methods', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ methods: ['ADMINISTRATIVE'] }) })
    })
    await page.route('**/auth/password-recovery/administrative/start', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ resetToken: 'test-token', expiresIn: 900 }) })
    })
    let completed = false
    await page.route('**/auth/password-recovery/complete', async (route) => {
      completed = true
      await route.continue()
    })

    const recovery = new RecoveryPage(page)
    await recovery.open()
    await recovery.login.fill('qa-user')
    await page.getByRole('button', { name: /continuar|continue/i }).click()
    await expect(recovery.newPassword).toBeVisible()

    await recovery.newPassword.fill('Senha@123')
    await recovery.confirmPassword.fill('Senha@124')
    await page.getByRole('button', { name: /redefinir senha|reset password/i }).click()

    await expect(page.getByText(/senhas nao conferem|passwords do not match/i)).toBeVisible()
    expect(completed).toBe(false)
  })
})

test.describe('módulo auth - reset pela API real', () => {
  const apiBaseUrl = process.env.API_BASE_URL?.replace(/\/+$/, '')
  const resetLogin = process.env.E2E_RESET_LOGIN || process.env.E2E_LOGIN
  const resetNewPassword = process.env.E2E_RESET_NEW_PASSWORD || process.env.E2E_PASSWORD

  test('executa reset de senha pela API', async ({ request }) => {
    if (!apiBaseUrl || !resetLogin || !resetNewPassword) {
      throw new Error('Defina API_BASE_URL, E2E_LOGIN e E2E_PASSWORD no .env')
    }

    const methodsResponse = await request.post(`${apiBaseUrl}/auth/password-recovery/methods`, {
      data: { login: resetLogin },
    })
    expect(methodsResponse.status()).toBe(200)
    expect((await methodsResponse.json()).methods).toContain('ADMINISTRATIVE')

    const startResponse = await request.post(
      `${apiBaseUrl}/auth/password-recovery/administrative/start`,
      { data: { login: resetLogin } },
    )
    expect(startResponse.status()).toBe(200)
    const { resetToken } = await startResponse.json()
    expect(resetToken).toEqual(expect.any(String))

    const completeResponse = await request.post(
      `${apiBaseUrl}/auth/password-recovery/complete`,
      {
        data: {
          login: resetLogin,
          resetToken,
          newPassword: resetNewPassword,
          confirmPassword: resetNewPassword,
        },
      },
    )

    expect(completeResponse.status()).toBe(200)
    await expect(completeResponse).toBeOK()
  })
})
