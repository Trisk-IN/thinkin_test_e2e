import type { Locator } from '@playwright/test';

/**
 * Valida invasão de texto entre duas colunas adjacentes de uma tabela HTML.
 * A aplicação não é alterada. Não depende de dados fixos, CSS classes ou env.
 * Destinado a tabelas convencionais LTR, sem colspan/rowspan na área validada.
 */
export interface ColumnTextOverlapOptions {
  /** Exige ao menos um registro que exercite o limite, inclusive wrap/truncamento. */
  requireConstrainedContent?: boolean;
  /** Tolerância geométrica em pixels CSS para arredondamento subpixel. */
  tolerancePx?: number;
}

export interface ColumnTextOverlapResult {
  validatedRows: number;
  constrainedRows: number;
  violations: Array<{ row: number; overflowPx: number }>;
}

export async function assertNoColumnTextOverlap(
  table: Locator,
  sourceColumn: string,
  adjacentColumn: string,
  options: ColumnTextOverlapOptions = {},
): Promise<ColumnTextOverlapResult> {
  const tolerancePx = options.tolerancePx ?? 1;
  if (!Number.isFinite(tolerancePx) || tolerancePx < 0 || tolerancePx > 2) {
    throw new Error('QA_TECHNICAL_FAILURE: tolerância inválida.');
  }
  await table.waitFor({ state: 'visible' });
  const sourceHeader = table.getByRole('columnheader', { name: sourceColumn, exact: true });
  const adjacentHeader = table.getByRole('columnheader', { name: adjacentColumn, exact: true });
  await sourceHeader.waitFor({ state: 'visible' });
  await adjacentHeader.waitFor({ state: 'visible' });
  if (await sourceHeader.count() !== 1 || await adjacentHeader.count() !== 1) {
    throw new Error('QA_TECHNICAL_FAILURE: cabeçalhos ausentes ou ambíguos.');
  }
  const sourceIndex = await sourceHeader.evaluate(el => {
    if (!(el instanceof HTMLTableCellElement) || el.colSpan !== 1 || el.rowSpan !== 1) return -1;
    return el.cellIndex;
  });
  const adjacentIndex = await adjacentHeader.evaluate(el => {
    if (!(el instanceof HTMLTableCellElement) || el.colSpan !== 1 || el.rowSpan !== 1) return -1;
    return el.cellIndex;
  });
  if (sourceIndex < 0 || adjacentIndex !== sourceIndex + 1) {
    throw new Error('QA_TECHNICAL_FAILURE: a função exige colunas HTML consecutivas à direita.');
  }

  try {
    await table.locator('tbody tr').first().waitFor({ state: 'visible' });
  } catch {
    throw new Error('QA_TECHNICAL_FAILURE: nenhuma linha ficou visível no prazo de carregamento.');
  }

  const result = await table.evaluate((element, { sourceIndex, adjacentIndex, tolerancePx }) => {
    if (!(element instanceof HTMLTableElement) || getComputedStyle(element).direction !== 'ltr') {
      throw new Error('QA_TECHNICAL_FAILURE: esta função suporta tabelas HTML convencionais LTR.');
    }

    const output = {
      validatedRows: 0,
      constrainedRows: 0,
      violations: [] as Array<{ row: number; overflowPx: number }>,
    };
    const isBoxVisible = (node: Element) => {
      const style = getComputedStyle(node);
      const box = node.getBoundingClientRect();
      return style.display !== 'none' && style.visibility === 'visible' &&
        style.opacity !== '0' && box.width > 0 && box.height > 0;
    };
    const clips = (value: string) => ['hidden', 'clip', 'scroll', 'auto'].includes(value);
    const verifySupportedStyle = (node: Element) => {
      const style = getComputedStyle(node);
      if (style.transform !== 'none' || style.clipPath !== 'none' ||
          (style.maskImage && style.maskImage !== 'none') ||
          (style.overflowX === 'clip' && style.getPropertyValue('overflow-clip-margin') !== '0px')) {
        throw new Error('QA_TECHNICAL_FAILURE: transformação, máscara ou clipping especial exige estratégia específica.');
      }
      return style;
    };
    for (const elementOrParent of (function* () {
      let node: Element | null = element;
      while (node) { yield node; node = node.parentElement; }
    })()) verifySupportedStyle(elementOrParent);

    const rows = Array.from(element.tBodies).flatMap(body => Array.from(body.rows));
    for (let rowNumber = 0; rowNumber < rows.length; rowNumber++) {
      const row = rows[rowNumber];
      if (!isBoxVisible(row)) continue;
      const allCells = Array.from(row.cells);
      // Uma linha de estado vazio não é um registro. Qualquer outra topologia complexa falha fechada.
      if (allCells.length === 1 && allCells[0].colSpan > 1) continue;
      if (allCells.some(cell => cell.colSpan !== 1 || cell.rowSpan !== 1)) {
        throw new Error('QA_TECHNICAL_FAILURE: colspan/rowspan no corpo da tabela não suportado.');
      }

      const source = row.cells[sourceIndex];
      const adjacent = row.cells[adjacentIndex];
      if (!source || !adjacent) throw new Error('QA_TECHNICAL_FAILURE: linha sem as duas células esperadas.');
      if (!source.textContent?.trim()) continue;
      if (!isBoxVisible(source) || !isBoxVisible(adjacent)) {
        throw new Error('QA_TECHNICAL_FAILURE: uma das células não possui geometria visível.');
      }
      const sourceBox = source.getBoundingClientRect();
      const adjacentBox = adjacent.getBoundingClientRect();
      const limit = Math.min(sourceBox.right, adjacentBox.left);
      const walker = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
      let text: Node | null;
      let hasVisibleText = false;
      let constrained = false;
      let maxOverflow = 0;

      while ((text = walker.nextNode())) {
        if (!text.textContent?.trim()) continue;
        const parent = text.parentElement;
        if (!parent) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        const rects = Array.from(range.getClientRects()).filter(rect => rect.width > 0 && rect.height > 0);
        if (!rects.length) continue;

        // A quebra em várias linhas também exercita a contenção horizontal.
        const lineTops = new Set(rects.map(rect => Math.round(rect.top * 2) / 2));

        for (const rect of rects) {
          let left = rect.left, right = rect.right, top = rect.top, bottom = rect.bottom;
          let hidden = false;
          let current: Element | null = parent;
          while (current && element.contains(current)) {
            const style = verifySupportedStyle(current);
            if (style.display === 'none' || style.visibility !== 'visible' || style.opacity === '0') {
              hidden = true;
              break;
            }
            // Inline comum não estabelece uma caixa de clipping.
            if (current instanceof HTMLElement && style.display !== 'inline' &&
                (clips(style.overflowX) || clips(style.overflowY))) {
              const box = current.getBoundingClientRect();
              const clipLeft = box.left + current.clientLeft;
              const clipTop = box.top + current.clientTop;
              if (clips(style.overflowX)) {
                left = Math.max(left, clipLeft);
                right = Math.min(right, clipLeft + current.clientWidth);
              }
              if (clips(style.overflowY)) {
                top = Math.max(top, clipTop);
                bottom = Math.min(bottom, clipTop + current.clientHeight);
              }
            }
            if (current === element) break;
            current = current.parentElement;
          }

          if (hidden || right <= left || bottom <= top) continue;
          hasVisibleText = true;
          // Range mede o texto antes do clipping: registra caso longo, inclusive corretamente truncado.
          if (rect.right > limit + tolerancePx ||
              rect.right > right + tolerancePx ||
              lineTops.size > 1) constrained = true;

          // Detecta invasão horizontal da coluna ou de sua fronteira com a adjacente.
          // Não exige que a coluna adjacente contenha texto; protege a área reservada.
          if (bottom > adjacentBox.top && top < adjacentBox.bottom) {
            maxOverflow = Math.max(maxOverflow, right - limit);
          }
        }
      }

      if (!hasVisibleText) {
        throw new Error('QA_TECHNICAL_FAILURE: registro não vazio sem fragmentos de texto visíveis.');
      }
      output.validatedRows++;
      if (constrained) output.constrainedRows++;
      if (maxOverflow > tolerancePx) {
        // Evita incluir nomes de usuários e outros dados pessoais no relatório.
        output.violations.push({ row: rowNumber + 1, overflowPx: Math.round(maxOverflow * 100) / 100 });
      }
    }
    return output;
  }, { sourceIndex, adjacentIndex, tolerancePx });

  if (result.violations.length) {
    throw new Error('FUNCTIONAL_FAILURE: sobreposição entre colunas ' +
      JSON.stringify({ sourceColumn, adjacentColumn, violations: result.violations }));
  }
  if (!result.validatedRows || (options.requireConstrainedContent && !result.constrainedRows)) {
    throw new Error('INSUFFICIENT_TEST_DATA: não há registro visível que exercite a condição solicitada.');
  }
  return result;
}

export { assertShortColumnTextVisible } from './table-layout.short-text.js';
