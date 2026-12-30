import { test, expect } from '@playwright/test'

import { LoginPage } from
  '../../thinkin-e2e/frontend/(auth)/login/login.page'

test('Descobrir estrutura da interface', async ({
  page
}, testInfo) => {

  const login = process.env.E2E_LOGIN
  const password = process.env.E2E_PASSWORD
  const route = process.env.DISCOVERY_ROUTE

  // Inicialmente, somente rotas confirmadas
  const allowedRoutes = new Set([
    '/monitoring/actions'
  ])

  if (!login || !password) {
    throw new Error('Credenciais QA não configuradas')
  }

  if (!route || !allowedRoutes.has(route)) {
    throw new Error('Rota não autorizada para descoberta')
  }

  // Autenticação

  const loginPage = new LoginPage(page)

  await loginPage.open()

  await page.getByRole('tab', {
    name: /^login$/i
  }).click()

  await page.getByLabel(/^login$/i).fill(login)

  await loginPage.password.fill(password)

  await loginPage.submit.click()

  await page.waitForURL(
    url => !url.pathname.endsWith('/login')
  )

  // Acessar funcionalidade

  await page.goto(route)

  const content = page.getByRole('region', {
    name: 'Content area'
  })

  await expect(content).toBeVisible()

  // Aguardar sinais de conteúdo da funcionalidade

  await expect.poll(async () => {
    return content.locator(
      'button, input, table, [role="grid"], a'
    ).count()
  }, {
    timeout: 45_000
  }).toBeGreaterThan(0)

  // Coletar estrutura da interface

  const uiContext = await content.evaluate(root => {

    return {

      buttons: Array.from(
        root.querySelectorAll('button')
      ).map(el => ({
        text: el.textContent?.trim(),
        ariaLabel: el.getAttribute('aria-label'),
        testId: el.getAttribute('data-testid'),
        title: el.getAttribute('title')
      })),

      fields: Array.from(
        root.querySelectorAll('input, select, textarea')
      ).map(el => ({
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute('type'),
        placeholder: el.getAttribute('placeholder'),
        ariaLabel: el.getAttribute('aria-label'),
        testId: el.getAttribute('data-testid')
      })),

      tables: Array.from(
        root.querySelectorAll('table, [role="grid"]')
      ).map(table => ({
        headers: Array.from(
          table.querySelectorAll(
            'th, [role="columnheader"]'
          )
        ).map(el => el.textContent?.trim())
      })),

      testIds: [
        ...new Set(
          Array.from(
            root.querySelectorAll('[data-testid]')
          ).map(el => el.getAttribute('data-testid'))
        )
      ]
    }
  })

  const result = {
    route,
    discoveredAt: new Date().toISOString(),
    ...uiContext
  }

  // Armazenar como evidência da execução

  await testInfo.attach('ui-context', {
    body: JSON.stringify(result, null, 2),
    contentType: 'application/json'
  })

  console.log(JSON.stringify(result, null, 2))
})