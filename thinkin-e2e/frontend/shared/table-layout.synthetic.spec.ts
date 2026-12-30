import { test, expect } from '@playwright/test';
import { assertNoColumnTextOverlap } from './table-layout';

const longText = 'NOME MUITO LONGO PARA ESTA COLUNA E PARA A SEGUINTE';
const cases = [
  { title: 'detecta texto invadindo a coluna vizinha', css: 'white-space:nowrap;overflow:visible', failure: 'FUNCTIONAL_FAILURE', text: longText },
  { title: 'aceita truncamento da célula', css: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis', text: longText },
  { title: 'aceita quebra de linha', css: 'white-space:normal;overflow-wrap:anywhere', text: longText },
  { title: 'não aprova cenário longo sem massa adequada', css: 'white-space:nowrap', failure: 'INSUFFICIENT_TEST_DATA', text: 'Nome' },
  { title: 'aceita truncamento em wrapper interno', css: 'white-space:nowrap;overflow:visible', text: longText, wrapper: true },
];

for (const item of cases) {
  test(item.title, async ({ page }) => {
    const cellContent = item.wrapper ? '<span class="clip">' + item.text + '</span>' : item.text;
    await page.setContent(`
      <style>
        table { table-layout: fixed; width: 240px; border-collapse: collapse; }
        td,th { width: 120px; padding: 4px; border: 1px solid gray; font: 14px Arial; }
        td:first-child { ${item.css} }
        .clip { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      </style>
      <table>
        <thead><tr><th>Origem</th><th>Vizinha</th></tr></thead>
        <tbody><tr><td>${cellContent}</td><td>Vizinha</td></tr></tbody>
      </table>
    `);
    const check = assertNoColumnTextOverlap(page.getByRole('table'), 'Origem', 'Vizinha', {
      requireConstrainedContent: true,
    });
    if (item.failure) {
      await expect(check).rejects.toThrow(item.failure);
    } else {
      const result = await check;
      expect(result.validatedRows).toBe(1);
      expect(result.constrainedRows).toBe(1);
      expect(result.violations).toEqual([]);
    }
  });
}

test('identifica coluna pelo nome e não pela posição fixa', async ({ page }) => {
  await page.setContent(`
    <style>table { table-layout: fixed; width: 360px; }
      td,th { width: 120px; }
      td:nth-child(2) { white-space: nowrap; overflow: visible; }
    </style>
    <table><thead><tr><th>Extra</th><th>Origem</th><th>Vizinha</th></tr></thead>
      <tbody><tr><td>Outro</td><td>${longText}</td><td>Vizinha</td></tr></tbody>
    </table>
  `);
  await expect(assertNoColumnTextOverlap(page.getByRole('table'), 'Origem', 'Vizinha', {
    requireConstrainedContent: true,
  })).rejects.toThrow('FUNCTIONAL_FAILURE');
});
