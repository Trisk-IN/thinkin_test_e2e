import { test, expect } from '@playwright/test'
import { LoginPage } from './login.page'

test.describe('módulo auth - login', () => {
  test('exibe a tela de login', async ({ page }) => {
    const login = new LoginPage(page)

    await login.open()
    await login.expectVisible()
  })

  test('bloqueia e-mail inválido sem chamar a API', async ({ page }) => {
    const login = new LoginPage(page)
    const formApiCalls: string[] = []

    page.on('request', (request) => {
      if (/\/auth\/(precheck|login)(?:\?|$)/.test(request.url())) {
        formApiCalls.push(request.url())
      }
    })

    await login.open()
    await login.email.fill('email-invalido')
    await login.password.fill('senha-valida')
    await login.submit.click()

    const emailIsValid = await login.email.evaluate(
      (element) => (element as HTMLInputElement).validity.valid,
    )
    expect(emailIsValid).toBe(false)
    await expect(page).toHaveURL(/\/login$/)
    expect(formApiCalls).toHaveLength(0)
  })

  test('exibe erro para senha curta sem chamar a API', async ({ page }) => {
    const login = new LoginPage(page)
    const formApiCalls: string[] = []

    page.on('request', (request) => {
      if (/\/auth\/(precheck|login)(?:\?|$)/.test(request.url())) {
        formApiCalls.push(request.url())
      }
    })

    await login.open()
    await login.email.fill('qa@example.com')
    await login.password.fill('123')
    await login.submit.click()

    await expect(page.getByText(/senha deve ter no minimo 6|password must be at least 6/i)).toBeVisible()
    await expect(page).toHaveURL(/\/login$/)
    expect(formApiCalls).toHaveLength(0)
  })

  test('abre o fluxo de recuperação de senha', async ({ page }) => {
    const login = new LoginPage(page)

    await login.open()
    await page.getByRole('link', { name: /esqueceu a senha|forgot password/i }).click()

    await expect(page).toHaveURL(/\/esqueci-senha$/)
    await expect(page.getByRole('heading', { name: /recuperar senha|recover password/i })).toBeVisible()
  })
})

test.describe('módulo auth - login pela API real', () => {
  const apiBaseUrl = process.env.API_BASE_URL?.replace(/\/+$/, '')
  const e2eLogin = process.env.E2E_LOGIN
  const e2ePassword = process.env.E2E_PASSWORD

  test('realiza login ou sinaliza recuperação obrigatória', async ({ request }) => {
    test.skip(
      !apiBaseUrl || !e2eLogin || !e2ePassword,
      'Defina API_BASE_URL, E2E_LOGIN e E2E_PASSWORD no .env',
    )

    const response = await request.post(`${apiBaseUrl}/auth/login`, {
      data: { login: e2eLogin, password: e2ePassword },
    })

    expect([200, 403]).toContain(response.status())
    const body = await response.json()

    if (response.status() === 403) {
      expect(body.code).toBe('PASSWORD_RECOVERY_REQUIRED')
      return
    }

    expect(body.mustChangePassword).toBe(false)
    expect(response.headers()['set-cookie']).toBeTruthy()
  })
})
