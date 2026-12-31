import { expect, type Locator } from '@playwright/test'

interface TableLoadingOptions {
  requiredColumns?: string[]
  timeout?: number
  minRows?: number
}

export async function waitForTableData(
  table: Locator,
  {
    requiredColumns = [],
    timeout = 60_000,
    minRows = 1,
  }: TableLoadingOptions = {},
) {
  await expect(table).toBeVisible({ timeout })

  await expect
    .poll(
      async () => {
        return table.evaluate((element, columns) => {
          const tableElement = element as HTMLTableElement

          if (tableElement.closest('[aria-busy="true"]')) {
            return 0
          }

          const headers = Array.from(
            tableElement.querySelectorAll('thead th'),
          )

          const columnIndexes = columns.map(name =>
            headers.findIndex(
              header => header.textContent?.trim() === name,
            ),
          )

          if (columnIndexes.includes(-1)) {
            return 0
          }

          const rows = Array.from(
            tableElement.querySelectorAll('tbody tr'),
          ) as HTMLTableRowElement[]

          return rows.filter(row => {
            if (
              row.getClientRects().length === 0 ||
              getComputedStyle(row).visibility === 'hidden'
            ) {
              return false
            }

            const cells = Array.from(row.cells)

            // Ignora linhas com células mescladas,
            // comuns em mensagens de estado vazio.
            if (cells.some(cell => cell.colSpan > 1)) {
              return false
            }

            const relevantCells = columnIndexes.length
              ? columnIndexes.map(index => cells[index])
              : cells

            return (
              relevantCells.length > 0 &&
              relevantCells.every(cell =>
                Boolean(
                  cell &&
                  cell.innerText.trim() &&
                  cell.getClientRects().length > 0,
                ),
              )
            )
          }).length
        }, requiredColumns)
      },
      {
        timeout,
        message: 'Aguardando registros preenchidos na tabela',
      },
    )
    .toBeGreaterThanOrEqual(minRows)
}