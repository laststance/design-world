import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Where every page of the site can be reached from. */
const HOME_PATH = '/'

/** One link of a page: where it stands, and where it leads. */
interface Link {
  readonly from: string
  readonly path: string
  /** The place on the page it leads to, without `#`; empty when it leads to the page. */
  readonly place: string
}

/**
 * Reads the links of the page that stay on the site, each with the address it leads to.
 *
 * @param page - The page.
 * @param from - The page's path.
 * @returns The links.
 */
async function linksOf(page: Page, from: string): Promise<Link[]> {
  const addresses = await page.locator('a[href]').evaluateAll((links) =>
    links
      .map((link) => new URL(link.getAttribute('href') ?? '', document.baseURI))
      .filter((address) => address.origin === window.location.origin)
      .map(({ pathname, hash }) => [pathname, decodeURIComponent(hash)]),
  )
  return addresses.map(([path = '', hash = '']) => ({
    from,
    path,
    place: hash.replace('#', ''),
  }))
}

test('every link of every page of the review build leads to a page of the site, and to a place that is on it', async ({
  page,
}) => {
  // Arrange
  test.setTimeout(120_000)
  const placesOn = new Map<string, ReadonlySet<string>>()
  const links: Link[] = []
  const waiting = [HOME_PATH]

  // Act
  // Open every page that a page before it links to, once, and read its links and the places on it
  for (let path = waiting.shift(); path !== undefined; path = waiting.shift()) {
    // A page already read, or a file that is no page (a Markdown copy, a variant's JSON, a still)
    if (placesOn.has(path)) {
      continue
    }
    const response = await page.request.get(path)
    const isPage = (response.headers()['content-type'] ?? '').includes('html')
    // A file that is no page has no place but itself; an address that does not answer has none, so a link to it is dead
    if (!isPage || !response.ok()) {
      placesOn.set(path, new Set(response.ok() ? [''] : []))
      continue
    }
    await page.goto(path)
    const ids = await page
      .locator('[id]')
      .evaluateAll((elements) => elements.map((element) => element.id))
    placesOn.set(path, new Set(['', ...ids]))
    const found = await linksOf(page, path)
    links.push(...found)
    waiting.push(...found.map((link) => link.path))
  }
  const deadLinks = links
    .filter(({ path, place }) => !(placesOn.get(path)?.has(place) ?? false))
    .map(
      ({ from, path, place }) =>
        `${from} -> ${path}${place === '' ? '' : `#${place}`}`,
    )

  // Assert
  expect([...placesOn.keys()]).toEqual(
    expect.arrayContaining([
      '/',
      '/atlas',
      '/atlas/components',
      '/atlas/components/drawer',
      '/atlas/components/modal',
      '/licence',
      '/specimens/drawer--overlay',
    ]),
  )
  expect(deadLinks).toEqual([])
})
