import type { Locator } from '@playwright/test';

export interface ShortColumnTextOptions {
  tolerancePx?: number;
  timeout?: number;
}

export interface ShortColumnTextResult {
  inspectedRows: number;
  eligibleRows: number;
  validatedRows: number;
  excludedRows: number;
}

/**
 * Valida a apresentação integral de textos que cabem fisicamente na coluna.
 *
 * Contrato: tabela HTML LTR convencional, sem células mescladas, com conteúdo
 * textual simples (inclusive texto acompanhado de ícone/avatar). O chamador
 * deve aguardar os dados reais com waitForTableData antes de usar esta função.
 * Não altera DOM, CSS, dados ou estado da aplicação.
 */
export async function assertShortColumnTextVisible(
  table: Locator,
  column: string,
  options: ShortColumnTextOptions = {},
): Promise<ShortColumnTextResult> {
  const tolerancePx = options.tolerancePx ?? 1;
  const timeout = options.timeout ?? 60_000;

  if (!Number.isFinite(tolerancePx) || tolerancePx < 0 || tolerancePx > 2 ||
      !Number.isFinite(timeout) || timeout <= 0 || !column.trim()) {
    throw new Error('QA_TECHNICAL_FAILURE: parâmetros inválidos na validação de texto curto.');
  }

  const header = table.getByRole('columnheader', { name: column, exact: true });
  try {
    await table.waitFor({ state: 'visible', timeout });
    await header.waitFor({ state: 'visible', timeout: 15_000 });
    await table.locator('tbody tr').first().waitFor({ state: 'visible', timeout });
  } catch {
    throw new Error('QA_TECHNICAL_FAILURE: tabela, cabeçalho ou registros não localizados no prazo.');
  }

  if (await header.count() !== 1) {
    throw new Error('QA_TECHNICAL_FAILURE: cabeçalho ausente ou ambíguo.');
  }

  const index = await header.evaluate(el =>
    el instanceof HTMLTableCellElement && el.colSpan === 1 && el.rowSpan === 1
      ? el.cellIndex : -1,
  );

  if (index < 0) {
    throw new Error('QA_TECHNICAL_FAILURE: cabeçalho incompatível com tabela HTML simples.');
  }

  const result = await table.evaluate((element, { index, tolerancePx }) => {
    if (!(element instanceof HTMLTableElement) ||
        getComputedStyle(element).direction !== 'ltr') {
      throw new Error('QA_TECHNICAL_FAILURE: requer tabela HTML convencional LTR.');
    }

    const output = {
      inspectedRows: 0,
      eligibleRows: 0,
      validatedRows: 0,
      excludedRows: 0,
      excludedDetails: [] as Array<{
        row: number;
        reason: 'MULTIPLE_LINES' | 'NO_AVAILABLE_WIDTH' | 'TEXT_WIDER_THAN_COLUMN';
        cellContentWidthPx: number;
        naturalWidthPx?: number;
        availableWidthPx?: number;
        leadingOffsetPx?: number;
        reservedTrailingPx?: number;
      }>,
      violations: [] as Array<{ row: number; reason: string }>,
    };

    const px = (value: string) => Number.parseFloat(value) || 0;
    const roundPx = (value: number) => Math.round(value * 100) / 100;
    const clips = (value: string) => ['hidden', 'clip', 'scroll', 'auto'].includes(value);
    const visibleBox = (node: Element) => {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return style.display !== 'none' && style.visibility === 'visible' &&
        Number(style.opacity) > 0 && rect.width > 0 && rect.height > 0;
    };

    // Geometrias com efeitos especiais não são interpretadas como aprovação.
    const supportedStyle = (node: Element) => {
      const style = getComputedStyle(node);
      if (style.transform !== 'none' || style.clipPath !== 'none' ||
          (style.maskImage && style.maskImage !== 'none') ||
          style.writingMode !== 'horizontal-tb' || style.direction !== 'ltr' ||
          (style.clip !== 'auto' && style.clip !== '') ||
          (style.overflowX === 'clip' && style.getPropertyValue('overflow-clip-margin') !== '0px') ||
          !['none', ''].includes(style.getPropertyValue('-webkit-line-clamp'))) {
        throw new Error('QA_TECHNICAL_FAILURE: geometria de texto exige estratégia específica.');
      }
      return style;
    };

    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = supportedStyle(node);
      if (style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) === 0) {
        throw new Error('QA_TECHNICAL_FAILURE: tabela está oculta por um ancestral.');
      }
    }

    const rows = Array.from(element.tBodies).flatMap(body => Array.from(body.rows));

    for (const [rowIndex, row] of rows.entries()) {
      if (!visibleBox(row)) continue;
      const cells = Array.from(row.cells);
      if (cells.length === 1 && cells[0].colSpan > 1) continue; // estado vazio
      if (cells.some(cell => cell.colSpan !== 1 || cell.rowSpan !== 1)) {
        throw new Error('QA_TECHNICAL_FAILURE: colspan/rowspan não suportado.');
      }

      const cell = row.cells[index];
      if (!cell) throw new Error('QA_TECHNICAL_FAILURE: linha sem a coluna esperada.');
      if (!cell.textContent?.trim()) continue;
      output.inspectedRows++;

      if (!visibleBox(cell)) {
        throw new Error('QA_TECHNICAL_FAILURE: célula com dados sem caixa visível.');
      }

      const cellStyle = supportedStyle(cell);
      const cellBox = cell.getBoundingClientRect();
      // Exclui bordas e padding; clientWidth também exclui a barra de rolagem.
      const contentLeft = cellBox.left + cell.clientLeft + px(cellStyle.paddingLeft);
      const contentRight = cellBox.left + cell.clientLeft + cell.clientWidth - px(cellStyle.paddingRight);

      const fragments: Array<{ rect: DOMRect; parent: HTMLElement }> = [];
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      let text: Node | null;
      while ((text = walker.nextNode())) {
        if (!text.textContent?.trim()) continue;
        const parent = text.parentElement;
        // Não considera títulos SVG, scripts ou outros conteúdos não textuais da célula.
        if (!(parent instanceof HTMLElement) ||
            /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(parent.tagName)) continue;

        let hidden = false;
        for (let node: Element | null = parent; node; node = node.parentElement) {
          const style = supportedStyle(node);
          if (style.display === 'none' || style.visibility !== 'visible') {
            hidden = true;
            break;
          }
          if (node === cell) break;
        }
        if (hidden) continue;

        const range = document.createRange();
        range.selectNodeContents(text);
        for (const rect of Array.from(range.getClientRects())) {
          if (rect.width > 0 && rect.height > 0) fragments.push({ rect, parent });
        }
      }

      if (!fragments.length || contentRight <= contentLeft) {
        throw new Error('QA_TECHNICAL_FAILURE: conteúdo não vazio sem geometria mensurável.');
      }

      const minLeft = Math.min(...fragments.map(f => f.rect.left));
      const maxRight = Math.max(...fragments.map(f => f.rect.right));
      const minTop = Math.min(...fragments.map(f => f.rect.top));
      const maxBottom = Math.max(...fragments.map(f => f.rect.bottom));

      // Testa candidatos de uma linha. Uma linha quebrada não é tomada como
      // prova de que o texto natural caberia em linha única.
      const sameLine = Math.max(...fragments.map(f => f.rect.top)) <
        Math.min(...fragments.map(f => f.rect.bottom));
      if (!sameLine) {
        output.excludedRows++;
        output.excludedDetails.push({
          row: rowIndex + 1,
          reason: 'MULTIPLE_LINES',
          cellContentWidthPx: roundPx(contentRight - contentLeft),
        });
        continue;
      }

      // Range mede os fragmentos reais antes do clipping CSS. Usar a união
      // preserva a largura de textos compostos por spans e inclui seus espaços.
      const naturalWidth = maxRight - minLeft;
      // Reserva o espaço à esquerda já ocupado por avatar/ícone/indentação.
      const start = Math.max(contentLeft, minLeft);
      let availableRight = contentRight;

      // Controles/ícones posteriores ocupam espaço próprio. Não os confunda
      // com a largura destinada ao texto. Não depende de classes do sistema.
      for (const item of cell.querySelectorAll('svg,img,button,input,select,textarea,canvas,video,[role="button"]')) {
        if (!visibleBox(item) || fragments.some(f => item.contains(f.parent))) continue;
        const box = item.getBoundingClientRect();
        if (box.left >= start && box.top < maxBottom && box.bottom > minTop) {
          availableRight = Math.min(availableRight, box.left);
        }
      }

      const availableWidth = availableRight - start;
      if (availableWidth <= 0 || naturalWidth > availableWidth + tolerancePx) {
        output.excludedRows++;
        output.excludedDetails.push({
          row: rowIndex + 1,
          reason: availableWidth <= 0 ? 'NO_AVAILABLE_WIDTH' : 'TEXT_WIDER_THAN_COLUMN',
          naturalWidthPx: roundPx(naturalWidth),
          availableWidthPx: roundPx(availableWidth),
          cellContentWidthPx: roundPx(contentRight - contentLeft),
          leadingOffsetPx: roundPx(start - contentLeft),
          reservedTrailingPx: roundPx(contentRight - availableRight),
        });
        continue; // caso longo: cabe ao helper de sobreposição validá-lo
      }

      output.eligibleRows++;
      let reason = '';
      if (minLeft < contentLeft - tolerancePx || maxRight > availableRight + tolerancePx) {
        reason = 'texto ultrapassa os limites físicos da área destinada à coluna';
      }

      for (const { rect, parent } of fragments) {
        if (reason) break;
        for (let node: Element | null = parent; node && cell.contains(node); node = node.parentElement) {
          const style = supportedStyle(node);
          if (Number(style.opacity) === 0 || style.display === 'none' || style.visibility !== 'visible') {
            reason = 'fragmento de texto invisível';
            break;
          }
          if (node instanceof HTMLElement && style.display !== 'inline' &&
              (clips(style.overflowX) || clips(style.overflowY))) {
            const box = node.getBoundingClientRect();
            let left = box.left + node.clientLeft;
            let right = left + node.clientWidth;
            const top = box.top + node.clientTop;
            const bottom = top + node.clientHeight;
            // Ellipsis é calculado na área de conteúdo, não na caixa com padding.
            if (style.textOverflow !== 'clip' && clips(style.overflowX)) {
              left += px(style.paddingLeft);
              right -= px(style.paddingRight);
            }
            if ((clips(style.overflowX) &&
                (rect.left < left - tolerancePx || rect.right > right + tolerancePx)) ||
                (clips(style.overflowY) &&
                (rect.top < top - tolerancePx || rect.bottom > bottom + tolerancePx))) {
              reason = 'texto que cabe na coluna foi cortado pelo overflow de um container';
              break;
            }
          }
          if (node === cell) break;
        }
      }

      if (reason) output.violations.push({ row: rowIndex + 1, reason });
      else output.validatedRows++;
    }

    return output;
  }, { index, tolerancePx });

  if (result.violations.length) {
    throw new Error('FUNCTIONAL_FAILURE: texto que cabe na coluna não está integralmente visível. ' +
      JSON.stringify({ column, violations: result.violations }));
  }

  if (!result.eligibleRows || !result.validatedRows) {
    throw new Error('INSUFFICIENT_TEST_DATA: nenhum texto visível de uma linha cabe no espaço da coluna ' +
      JSON.stringify({
        column,
        inspectedRows: result.inspectedRows,
        excludedRows: result.excludedRows,
        excludedDetails: result.excludedDetails.slice(0, 50),
      }));
  }

  return {
    inspectedRows: result.inspectedRows,
    eligibleRows: result.eligibleRows,
    validatedRows: result.validatedRows,
    excludedRows: result.excludedRows,
  };
}