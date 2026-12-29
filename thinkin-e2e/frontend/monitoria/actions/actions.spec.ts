// POC DE ESCRITA QA - rascunho gerado por IA; NÃO aprovado para merge ou execução.
import { test, expect, type Page } from '@playwright/test'
import { LoginPage } from '../../(auth)/login/login.page'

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

test.describe('Monitoria - Tela de Ações', () => {
  test.beforeEach(async ({ page }) => {
    if (!e2eLogin || !e2ePassword) {
      throw new Error('Configure E2E_LOGIN e E2E_PASSWORD no ambiente de QA')
    }
    await authenticate(page)
    await page.goto('/monitoria/actions')
  })

  test('CT-01: Exibição de nome de monitor com caracteres excedentes', async ({ page }) => {
    const monitorNameContainer = page.getByTestId('monitor-name-display')
    await expect(monitorNameContainer).toBeVisible()
    
    const box = await monitorNameContainer.boundingBox()
    const parentBox = await monitorNameContainer.evaluateHandle((el) => el.parentElement?.getBoundingClientRect())
    const parentRect = await parentBox.jsonValue()

    if (box && parentRect) {
      expect(box.width).toBeLessThanOrEqual(parentRect.width)
    }
  })

  test('CT-02: Exibição normal de nome curto', async ({ page }) => {
    const monitorNameContainer = page.getByTestId('monitor-name-display')
    await expect(monitorNameContainer).toBeVisible()
    await expect(monitorNameContainer).not.toBeEmpty()
  })

  test('CT-03: Verificação de integridade do layout da tela de Ações', async ({ page }) => {
    const container = page.locator('main')
    await expect(container).toBeVisible()
    
    const monitorNameContainer = page.getByTestId('monitor-name-display')
    const siblingElement = monitorNameContainer.evaluateHandle((el) => el.nextElementSibling)
    
    await expect(monitorNameContainer).toBeVisible()
    const box = await monitorNameContainer.boundingBox()
    
    if (box) {
      const isOutside = await page.evaluate((b) => {
        const containerRect = document.querySelector('main')?.getBoundingClientRect()
        if (!containerRect) return false
        return b.x + b.width > containerRect.right
      }, box)
      
      expect(isOutside, 'O nome do monitor não deve ultrapassar os limites do container principal').toBe(false)
    }
  })
})