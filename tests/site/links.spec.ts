import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * The time a test that reads a part of the build's pages allows for each page: its load, the reading of its links and
 * the answers of the files they lead to.
 */
const MS_PER_PAGE = 5_000

/** The specimens' pages: bare documents whose island draws the specimen after the page has loaded. */
const SPECIMEN_PAGE = /^\/specimens\//u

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

/**
 * Opens a page and waits until it holds every place it will hold.
 *
 * A specimen's page is drawn by a client-only island, so a read right after the load can come before the island has
 * drawn the specimen: the specimen's own `#sp-top` was missing on one read and there on the next in WebKit, which made
 * a link to it look dead. The page says it is whole with `data-specimen-ready`, which this waits for.
 *
 * @param page - The browser's page.
 * @param address - The page's path.
 */
async function openWholePage(page: Page, address: string): Promise<void> {
  await page.goto(address)
  // A specimen's page is whole once its island has run and the page says so
  if (SPECIMEN_PAGE.test(address)) {
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
  }
}

/**
 * Reads the places that a page the browser is on has: the page itself (the empty place) and each `id` on it.
 *
 * @param page - The page, once its address is open.
 * @returns The places, the empty one included.
 */
async function placesOnOpenPage(page: Page): Promise<ReadonlySet<string>> {
  const ids = await page
    .locator('[id]')
    .evaluateAll((elements) => elements.map((element) => element.id))
  return new Set(['', ...ids])
}

/**
 * Writes a path as the same page is written wherever it is read: without the slash that ends a folder.
 *
 * @param path - A path of the site.
 * @returns The path, with no slash at its end unless it is the home page's.
 *
 * @example
 * ```ts
 * withoutFinalSlash('/atlas/color/') // => '/atlas/color'
 * ```
 */
function withoutFinalSlash(path: string): string {
  return path.length > 1 ? path.replace(/\/$/u, '') : path
}

/** What the server answers for a path that a link leads to. */
interface Answer {
  readonly isOk: boolean
  readonly isPage: boolean
}

/** How many paths the test asks the server for at once: the Variants index alone leads to hundreds of entries. */
const REQUESTS_AT_ONCE = 16

/**
 * Asks the server once for each path that the links lead to: whether it answers, and whether what it sends is a page.
 *
 * A path is asked with HEAD, which carries the status and the type of what a GET sends and none of its body: an entry's
 * page is 288 kB, and the Variants index leads to 467 of them, so a GET of each took 2.9s here and over five seconds on
 * the runner, the whole time that one page is given. The paths are asked in groups, a group's requests side by side.
 *
 * @param page - The browser's page, whose requests carry the site's address.
 * @param links - The links of a part of the build's pages.
 * @returns The answer for each path the links lead to.
 */
async function answersTo(
  page: Page,
  links: readonly Link[],
): Promise<Map<string, Answer>> {
  const answers = new Map<string, Answer>()
  // Each path once, however many pages lead to it
  const paths = [...new Set(links.map(({ path }) => path))]
  // One group of paths at a time, so that the server is never asked for hundreds of files at once
  for (let first = 0; first < paths.length; first += REQUESTS_AT_ONCE) {
    const group = paths.slice(first, first + REQUESTS_AT_ONCE)
    const responses = await Promise.all(
      group.map(async (path) => page.request.head(path)),
    )
    // Each answer is kept under the path that was asked
    for (const [index, response] of responses.entries()) {
      answers.set(group[index] ?? '', {
        isOk: response.ok(),
        isPage: (response.headers()['content-type'] ?? '').includes('html'),
      })
    }
  }
  return answers
}

/**
 * Opens each page that a link leads to a place on and that is not one of the part's own, to read the places on it.
 *
 * @param page - The browser's page.
 * @param links - The links of a part of the build's pages.
 * @param answers - What the server answers for each path the links lead to.
 * @param placesOn - The places on each page read so far, by path; the pages opened here are added to it.
 */
async function readPlacesOnOtherPages(
  page: Page,
  links: readonly Link[],
  answers: ReadonlyMap<string, Answer>,
  placesOn: Map<string, ReadonlySet<string>>,
): Promise<void> {
  // Each link to a place on a page that answers and has not been read
  for (const { path, place } of links) {
    const answer = answers.get(path)
    const isUnread =
      place !== '' &&
      answer?.isOk === true &&
      answer.isPage &&
      !placesOn.has(withoutFinalSlash(path))
    // Open the page once, for its places
    if (isUnread) {
      await openWholePage(page, path)
      placesOn.set(withoutFinalSlash(path), await placesOnOpenPage(page))
    }
  }
}

/**
 * Names the links that lead nowhere: to an address that does not answer, or to a place that is not on its page.
 *
 * @param links - The links of a part of the build's pages.
 * @param answers - What the server answers for each path the links lead to.
 * @param placesOn - The places on each page that a link leads a place on.
 * @returns One line for each dead link, `from -> path#place`.
 */
function deadLinksAmong(
  links: readonly Link[],
  answers: ReadonlyMap<string, Answer>,
  placesOn: ReadonlyMap<string, ReadonlySet<string>>,
): string[] {
  return links
    .filter(({ path, place }) => {
      // An address that does not answer has no place, so a link to it is dead
      if (answers.get(path)?.isOk !== true) {
        return true
      }
      // A link to the page, or to a file that is no page (a Markdown copy, a variant's JSON, a still), has no place but
      // itself; any other link needs its place on the page
      return (
        place !== '' &&
        !(placesOn.get(withoutFinalSlash(path))?.has(place) ?? false)
      )
    })
    .map(
      ({ from, path, place }) =>
        `${from} -> ${path}${place === '' ? '' : `#${place}`}`,
    )
}

// Every page of the build, in parts of ten pages, each a test of its own so that the part that fails names itself and no
// one test sets the time of the run (it was one test of every page, at 132 s). The pages come from the build's own files,
// so a page that no link leads to is under the rule too.
for (const part of pagesInParts(builtAddresses('.html'))) {
  test(`every link of ${part.name} leads to a page of the site, and to a place that is on it`, async ({
    page,
  }) => {
    // Arrange
    test.setTimeout(MS_PER_PAGE * part.addresses.length)
    const placesOn = new Map<string, ReadonlySet<string>>()
    const links: Link[] = []

    // Act
    // Open each page of the part once, and read its links and the places on it
    for (const address of part.addresses) {
      await openWholePage(page, address)
      placesOn.set(withoutFinalSlash(address), await placesOnOpenPage(page))
      links.push(...(await linksOf(page, address)))
    }
    const answers = await answersTo(page, links)
    await readPlacesOnOtherPages(page, links, answers, placesOn)
    const deadLinks = deadLinksAmong(links, answers, placesOn)

    // Assert
    expect(part.addresses.length).toBeGreaterThan(0)
    expect(deadLinks).toEqual([])
  })
}

test('the review build holds the pages that the links of the site lead to, from the home page to a specimen', () => {
  // Arrange
  const addresses = builtAddresses('.html')

  // Act
  const known = [
    '/',
    '/atlas',
    '/atlas/components',
    '/atlas/components/drawer',
    '/atlas/components/modal',
    '/licence',
    '/specimens/drawer--overlay',
  ].filter((address) => addresses.includes(address))

  // Assert
  expect(known).toEqual([
    '/',
    '/atlas',
    '/atlas/components',
    '/atlas/components/drawer',
    '/atlas/components/modal',
    '/licence',
    '/specimens/drawer--overlay',
  ])
})
