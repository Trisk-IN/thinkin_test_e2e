import { expect, type Locator, type Page } from '@playwright/test'
import { closeFeedIfOpen } from './page-layout'

export interface ViewModeOptions {
  /** Actual accessible name from the task or confirmed UI. */
  buttonName: string
  role?: 'button' | 'tab' | 'radio'
  /** Optional confirmed container for disambiguating controls. */
  scope?: Locator
  /** A unique marker for the requested view, not a global container. */
  ready: Locator
  /** Set only if the control really exposes this selection attribute. */
  selectedAttribute?: 'aria-pressed' | 'aria-selected' | 'aria-checked' | 'data-state'
  selectedValue?: string
  /** Data barrier (or explicit expected empty-state check) for the chosen view. */
  waitForData: () => Promise<unknown>
  /** Defaults to true; set false for tests of the Feed itself. */
  closeFeed?: boolean
  actionTimeout?: number
  readyTimeout?: number
}

/**
 * Select a view without reloading the page, confirm its state and
 * wait for the data relevant to the caller. Works with real app controls.
 */
export async function selectViewMode(
  page: Page,
  {
    buttonName,
    role = 'button',
    scope,
    ready,
    selectedAttribute,
    selectedValue = 'true',
    waitForData,
    closeFeed = true,
    actionTimeout = 15_000,
    readyTimeout = 60_000,
  }: ViewModeOptions,
): Promise<void> {
  if (!buttonName.trim()) {
    throw new Error('VIEW_MODE_FAILURE: informe o nome acessível real do controle.')
  }
  if (typeof waitForData !== 'function') {
    throw new Error('VIEW_MODE_FAILURE: informe a validação dos dados do modo.')
  }

  if (closeFeed) await closeFeedIfOpen(page)

  const button = (scope ?? page).getByRole(role, {
    name: buttonName,
    exact: true,
  })

  await expect(button, 'Controle de visualização: ' + buttonName)
    .toBeVisible({ timeout: actionTimeout })
  await expect(button).toBeEnabled({ timeout: actionTimeout })

  if (selectedAttribute) {
    const selected = await button.getAttribute(selectedAttribute, {
      timeout: actionTimeout,
    })

    if (selected !== selectedValue) {
      await button.click({ timeout: actionTimeout })
    }

    await expect(button, 'VIEW_MODE_FAILURE: modo não selecionado: ' + buttonName)
      .toHaveAttribute(selectedAttribute, selectedValue, {
        timeout: actionTimeout,
      })
  } else {
    // Without a confirmed selection attribute, use the unique view marker
    // to avoid toggling an already active mode. Caller must supply a marker
    // that is exclusive to this view, including during loading.
    if (!(await ready.isVisible())) {
      await button.click({ timeout: actionTimeout })
    }
  }

  if (closeFeed) await closeFeedIfOpen(page)

  await expect(ready, 'VIEW_MODE_FAILURE: visualização não foi renderizada: ' + buttonName)
    .toBeVisible({ timeout: readyTimeout })

  // Always repeat the data barrier, even if the view was already selected.
  // Never ignore or catch the caller's assertion failure.
  await waitForData()
}