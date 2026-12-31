// POC DE ESCRITA QA - rascunho gerado por IA; NÃO aprovado para merge ou execução.
import { test, expect } from '@playwright/test'
import { authenticate } from '../../shared/auth'
import { navigateToFeature } from '../../shared/navigation'
import { selectViewMode } from '../../shared/view-mode'
import { waitForTableData } from '../../shared/data-loading'
import { assertNoColumnTextOverlap, assertShortColumnTextVisible } from '../../shared/table-layout'

test.describe('Monitoria - Ações de Monitorias', () => {
  test.beforeEach(async ({ page }) => {
    await authenticate(page)
    await navigateToFeature(page, {
      strategy: 'menu',
      steps: [{ role: 'button', name: 'Monitoria', exact: true }, { role: 'link', name: 'Ações de Monitorias', exact: true }],
      ready: page.getByRole('heading', { name: 'Ações de Monitorias', exact: true })
    })
  })

  test('CT-01: Validação de exibição de nomes extensos na Tabela', async ({ page }) => {
    const table = page.getByRole('table')

    await selectViewMode(page, {
      buttonName: 'Visualização tabela',
      ready: table,
      waitForData: () => waitForTableData(table, {
        requiredColumns: ['Monitorado por', 'Monitorado'],
        timeout: 60_000
      })
    })

    await assertNoColumnTextOverlap(table, 'Monitorado por', 'Monitorado', { requireConstrainedContent: true })
  })

  test('CT-02: Exibição de nomes curtos sem truncamento', async ({ page }) => {
    const table = page.getByRole('table')

    await selectViewMode(page, {
      buttonName: 'Visualização tabela',
      ready: table,
      waitForData: () => waitForTableData(table, {
        requiredColumns: ['Monitorado por'],
        timeout: 60_000
      })
    })

    await assertShortColumnTextVisible(table, 'Monitorado por')
  })

  test('CT-03: Preservação da integridade da interface no modo Card', async ({ page }) => {
    const table = page.getByRole('table')

    // Alterna para Card e valida conteúdo
    await selectViewMode(page, {
      buttonName: 'Visualização grade',
      ready: page.locator('.card-item').first(),
      waitForData: () => expect(page.locator('.card-item').first()).toContainText(/./, { timeout: 60_000 })
    })

    // Retorna para Tabela e valida alinhamento com dados reais
    await selectViewMode(page, {
      buttonName: 'Visualização tabela',
      ready: table,
      waitForData: () => waitForTableData(table, {
        requiredColumns: ['Monitorado por', 'Monitorado'],
        timeout: 60_000
      })
    })

    const monitoradoPorHeader = page.getByRole('columnheader', { name: 'Monitorado por', exact: true })
    const monitoradoHeader = page.getByRole('columnheader', { name: 'Monitorado', exact: true })

    // Assertion funcional de alinhamento e persistência de dados
    const boxPor = await monitoradoPorHeader.boundingBox()
    const boxMonitorado = await monitoradoHeader.boundingBox()
    
    expect(boxPor).not.toBeNull()
    expect(boxMonitorado).not.toBeNull()
    expect(boxPor!.x).toBeLessThan(boxMonitorado!.x)
    
    const firstRowMonitoradoPor = table.getByRole('row').nth(1).getByRole('cell').nth(0)
    await expect(firstRowMonitoradoPor).toBeVisible({ timeout: 15_000 })
  })
})