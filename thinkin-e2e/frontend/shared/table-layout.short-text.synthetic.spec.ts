import { test, expect, type Page } from '@playwright/test';
import { assertShortColumnTextVisible } from './table-layout.short-text'; 

// Fixtures isoladas: não acessam nem alteram dados da aplicação.
async function fixture(page: Page, rows: string) {
  await page.setContent(`
    <style>
      table { table-layout: fixed; width: 360px; border-collapse: collapse; }
      th, td { width: 180px; padding: 4px 8px; border: 1px solid #777;
               font: 16px Arial; box-sizing: border-box; }
      img { vertical-align: middle; margin-right: 4px; }
    </style>
    <table>
      <thead><tr><th>Origem</th><th>Adjacente</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `);
  return page.getByRole('table');
}

const longText = 'Conteúdo extremamente comprido que seguramente excede a largura da coluna de teste';
const longRow = `<tr><td><span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${longText}</span></td><td>Outro dado</td></tr>`;

test.describe('Helper de texto curto — fixtures sintéticas', () => {
  test('valida texto que cabe integralmente', async ({ page }) => {
    const table = await fixture(page, '<tr><td>Texto curto</td><td>Outro dado</td></tr>');
    const result = await assertShortColumnTextVisible(table, 'Origem');
    expect(result.validatedRows).toBe(1);
  });

  test('reprova quando um container menor corta texto que cabe na coluna', async ({ page }) => {
    const table = await fixture(page, '<tr><td><span style="display:block;width:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Texto curto</span></td><td>Outro dado</td></tr>');
    await expect(assertShortColumnTextVisible(table, 'Origem'))
      .rejects.toThrow(/FUNCTIONAL_FAILURE/);
  });

  test('não aprova quando só há texto longo', async ({ page }) => {
    const table = await fixture(page, longRow);
    await expect(assertShortColumnTextVisible(table, 'Origem'))
      .rejects.toThrow(/INSUFFICIENT_TEST_DATA/);
  });

  test('seleciona os registros elegíveis entre os demais', async ({ page }) => {
    const table = await fixture(page, longRow +
      '<tr><td>Texto curto</td><td>Outro dado</td></tr>');
    const result = await assertShortColumnTextVisible(table, 'Origem');
    expect(result.validatedRows).toBe(1);
    expect(result.excludedRows).toBe(1);
  });

  test('reprova texto curto cortado mesmo se outro registro estiver correto', async ({ page }) => {
    const table = await fixture(page, '<tr><td>Texto curto</td><td>Outro dado</td></tr>' +
      '<tr><td><span style="display:block;width:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Outro texto</span></td><td>Outro dado</td></tr>');
    await expect(assertShortColumnTextVisible(table, 'Origem'))
      .rejects.toThrow(/FUNCTIONAL_FAILURE/);
  });

  test('valida texto acompanhado de ícone sem usar seu tamanho em caracteres', async ({ page }) => {
    const table = await fixture(page, '<tr><td><svg width="28" height="18" style="vertical-align:middle;margin-right:4px" aria-hidden="true"><circle cx="8" cy="8" r="7"/></svg><span>Texto curto</span></td><td>Outro dado</td></tr>');
    const result = await assertShortColumnTextVisible(table, 'Origem');
    expect(result.validatedRows).toBe(1);
  });

  test('não aprova coluna vazia', async ({ page }) => {
    const table = await fixture(page, '<tr><td></td><td>Outro dado</td></tr>');
    await expect(assertShortColumnTextVisible(table, 'Origem'))
      .rejects.toThrow(/INSUFFICIENT_TEST_DATA/);
  });

  test('não confunde texto da coluna adjacente com a origem', async ({ page }) => {
    const table = await fixture(page, '<tr><td>Texto curto</td><td><span style="display:block;width:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Outro texto</span></td></tr>');
    const result = await assertShortColumnTextVisible(table, 'Origem');
    expect(result.validatedRows).toBe(1);
  });
});
