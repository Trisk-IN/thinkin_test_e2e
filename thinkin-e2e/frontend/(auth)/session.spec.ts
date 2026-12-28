import { test, expect } from '@playwright/test'

test.describe('módulo auth - sessão', () => {
  test('redireciona rota protegida para o login sem sessão', async ({ page }) => {
    await page.goto('/')

    await expect(page).toHaveURL(/\/login$/)
  })
})
