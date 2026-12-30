import { expect, type Page } from '@playwright/test'

export async function closeFeedIfOpen(
  page: Page,
  keepFeedOpen = false
) {
  const pathname = new URL(page.url()).pathname

  // Não interferir nos testes relacionados ao Feed.
  if (
    keepFeedOpen ||
    pathname === '/feed' ||
    pathname.startsWith('/feed/')
  ) {
    return
  }

  const feedButton = page.getByRole('button', {
    name: 'Feed Visibilidade',
    exact: true
  })

  await expect(feedButton).toBeVisible()

  const feedHeading = page.getByRole('heading', {
    name: 'Novo Post',
    exact: true
  })

  // Verifica se o conteúdo do Feed está efetivamente
  // exposto na interface, mesmo se permanecer no DOM.
  const isFeedExposed = async () => {
    if (!(await feedHeading.isVisible())) {
      return false
    }

    return feedHeading.evaluate(el => {
      const rect = el.getBoundingClientRect()

      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2

      const visibleElement = document.elementFromPoint(x, y)

      return visibleElement !== null &&
        el.contains(visibleElement)
    })
  }

  if (await isFeedExposed()) {
    await feedButton.click()
  }

  await expect.poll(isFeedExposed, {
    message: 'O Feed lateral deve estar fechado'
  }).toBe(false)
}