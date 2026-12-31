import { expect, type Locator, type Page } from '@playwright/test'
import { closeFeedIfOpen } from './page-layout'

type MenuRole = 'button' | 'link' | 'menuitem' | 'tab'

export interface MenuStep {
  name: string
  role: MenuRole
  /** Use only for a confirmed expandable control with aria-expanded. */
  expand?: boolean
  /** Optional confirmed container for disambiguating controls. */
  scope?: Locator
}

interface NavigationBaseOptions {
  /** Visible, unique marker specific to the intended screen. */
  ready: Locator
  /** Defaults to true for protected screens; false for Feed tests. */
  closeFeed?: boolean
  navigationTimeout?: number
  actionTimeout?: number
  readyTimeout?: number
  /** Optional readiness barrier when the screen loads records immediately. */
  waitForData?: () => Promise<unknown>
}

export type NavigationOptions = NavigationBaseOptions & (
  | {
      strategy: 'route'
      /** Confirmed route or grounded candidate; relative to current QA origin. */
      path: string
      /** Optional confirmed canonical path for an expected redirect. */
      expectedPath?: string
    }
  | {
      strategy: 'menu'
      /** Optional module entry point; omit to navigate from the current page. */
      startPath?: string
      /** Actual accessible names, in navigation order. */
      steps: MenuStep[]
      expectedPath?: string
    }
)

function qaOrigin(page: Page): string {
  const current = new URL(page.url())
  if (!['http:', 'https:'].includes(current.protocol)) {
    throw new Error('NAVIGATION_FAILURE: autentique no ambiente de QA antes de navegar.')
  }
  return current.origin
}

function localUrl(path: string, origin: string): URL {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    throw new Error('NAVIGATION_FAILURE: informe uma rota relativa do ambiente de QA.')
  }
  const target = new URL(path, origin)
  if (target.origin !== origin || target.username || target.password) {
    throw new Error('NAVIGATION_FAILURE: destino fora da origem autorizada.')
  }
  return target
}

function normalizedPath(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}

/** Open a protected feature and prove the intended screen is present. */
export async function navigateToFeature(
  page: Page,
  options: NavigationOptions,
): Promise<void> {
  const origin = qaOrigin(page)
  const {
    ready,
    closeFeed = true,
    navigationTimeout = 90_000,
    actionTimeout = 15_000,
    readyTimeout = 60_000,
    waitForData,
  } = options

  async function checkOrigin() {
    if (qaOrigin(page) !== origin) {
      throw new Error('NAVIGATION_FAILURE: a página saiu da origem de QA.')
    }
  }

  async function goTo(path: string) {
    const response = await page.goto(localUrl(path, origin).href, {
      waitUntil: 'domcontentloaded',
      timeout: navigationTimeout,
    })
    if (response && response.status() >= 400) {
      throw new Error('NAVIGATION_FAILURE: HTTP ' + response.status() + ' ao navegar.')
    }
    await checkOrigin()
  }

  if (options.strategy === 'route') {
    await goTo(options.path)
  } else {
    if (!options.steps.length) {
      throw new Error('NAVIGATION_FAILURE: informe os controles reais do menu.')
    }
    if (options.startPath) await goTo(options.startPath)

    for (const step of options.steps) {
      await checkOrigin()
      if (closeFeed) await closeFeedIfOpen(page)

      const scope = step.scope ?? page
      const control = scope.getByRole(step.role, {
        name: step.name,
        exact: true,
      })
      await expect(control, 'Controle de navegação: ' + step.name)
        .toBeVisible({ timeout: actionTimeout })
      await expect(control).toBeEnabled({ timeout: actionTimeout })

      if (step.role === 'link') {
        const href = await control.getAttribute('href', { timeout: actionTimeout })
        if (href && new URL(href, page.url()).origin !== origin) {
          throw new Error('NAVIGATION_FAILURE: link aponta para uma origem externa.')
        }
      }

      if (step.expand) {
        if (await control.getAttribute('aria-expanded', { timeout: actionTimeout }) !== 'true') {
          await control.click({ timeout: actionTimeout })
        }
        await expect(control).toHaveAttribute('aria-expanded', 'true', {
          timeout: actionTimeout,
        })
      } else {
        await control.click({ timeout: actionTimeout })
      }
    }
  }

  const expectedPath = options.expectedPath ??
    (options.strategy === 'route' ? options.path : undefined)

  if (expectedPath) {
    const expected = localUrl(expectedPath, origin)
    await page.waitForURL(
      url => url.origin === origin &&
        normalizedPath(url.pathname) === normalizedPath(expected.pathname) &&
        (!expected.search || url.search === expected.search) &&
        (!expected.hash || url.hash === expected.hash),
      { timeout: navigationTimeout },
    )
  }

  await checkOrigin()
  if (closeFeed) await closeFeedIfOpen(page)

  // A URL alone does not prove that the intended feature was rendered.
  await expect(ready, 'NAVIGATION_FAILURE: marcador da funcionalidade não encontrado')
    .toBeVisible({ timeout: readyTimeout })

  if (waitForData) await waitForData()
  await checkOrigin()
}