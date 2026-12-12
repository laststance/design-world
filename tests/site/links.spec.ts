import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * The time a test that reads a part of the build's pages allows for each page: its load, the reading of its links and
 * the answers of the files they lead to.
 */
const MS_PER_PAGE = 5_000

/** The specimens' pages: bare documents whose client-only island draws the specimen after the page has loaded. */
const SPECIMEN_PAGE = /^\/specimens\//u

/** One link of a page: where it stands, and where it leads. */
interface Link {
  readonly from: string
  readonly path: string
  /** The place on the page it leads to, without `#`; empty when it leads to the page. */
  readonly place: string
}

/** What one read of an open page holds: the places on it and the links on it that stay on the site. */
interface PageRead {
  /** The places that the page has: the page itself (the empty place) and each `id` on it. */
  readonly places: ReadonlySet<string>
  /** The links of the page that stay on the site, each with the address it leads to. */
  readonly links: readonly Link[]
}

/**
 * Opens a page and waits until it is whole.
 *
 * A specimen's page is drawn by a client-only island after the load, so a read right after the load found the page before
 * the island had drawn the specimen in Chromium and Firefox, and in the middle of it in WebKit, which read the places
 * before the island ran and the links after it, and `#sp-top` of a specimen looked dead. The page says it is whole with
 * `data-specimen-ready`, which this waits for.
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
 * Reads the places that a page the browser is on has, and its links that stay on the site, in one step of the page, so
 * that the two are of one state of it.
 *
 * @param page - The page, once its address is open.
 * @param from - The page's path.
 * @returns The places on the page, the empty one included, and its links.
 */
async function readOpenPage(page: Page, from: string): Promise<PageRead> {
  const read = await page.evaluate(() => ({
    ids: [...document.querySelectorAll('[id]')].map((element) => element.id),
    addresses: [...document.querySelectorAll('a[href]')]
      .map((link) => new URL(link.getAttribute('href') ?? '', document.baseURI))
      .filter((address) => address.origin === window.location.origin)
      .map(({ pathname, hash }) => [pathname, decodeURIComponent(hash)]),
  }))
  return {
    places: new Set(['', ...read.ids]),
    links: read.addresses.map(([path = '', hash = '']) => ({
      from,
      path,
      place: hash.replace('#', ''),
    })),
  }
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

/**
 * What the server has answered this worker, by path. The build does not change while the suite runs, and the pages of
 * the site link to many of the same pages (their trees, the header, the footer), so each path is asked once in a worker
 * and the parts after it read the answer. 30 parts asked the one server 6,397 times for 873 paths, while it served 16
 * workers, and parts ran out of their time waiting for the answers (#904).
 */
const answersSoFar = new Map<string, Answer>()

/**
 * Asks the server for each path that the links lead to and that this worker has not asked yet: whether it answers, and
 * whether what it sends is a page.
 *
 * A path is asked with HEAD, which carries the status and the type of what a GET sends and none of its body: an entry's
 * page is 288 kB, and the Variants index leads to 467 of them, so a GET of each took 2.9s here and over five seconds on
 * the runner, the whole time that one page is given.
 *
 * The page asks, with `fetch`, so that every request goes through the browser's own connections to the server, which the
 * page loads use too: a browser holds at most six to one server and keeps them open, and the rest wait their turn.
 * Playwright's request context opened a new connection for each request in flight. A part asked 16 paths at once, so a
 * Mac's 16 workers opened up to 256 connections at once to the one `blume preview`, whose listen queue holds 128
 * (`kern.ipc.somaxconn`; Linux holds 4,096), and macOS resets each connection past it: `connect ECONNRESET`, or a HEAD that
 * waits out the test's time (#904).
 *
 * @param page - The browser's page, on a page of the site, whose `fetch` asks the server.
 * @param links - The links of a part of the build's pages.
 * @returns The answer for each path the links lead to, among those of the parts before it in this worker.
 */
async function answersTo(
  page: Page,
  links: readonly Link[],
): Promise<ReadonlyMap<string, Answer>> {
  // Each path once, however many pages lead to it, and only a path that no part before this one asked
  const paths = [...new Set(links.map(({ path }) => path))].filter(
    (path) => !answersSoFar.has(path),
  )
  const answers = await page.evaluate(
    async (asked) =>
      Promise.all(
        asked.map(async (path): Promise<[string, Answer]> => {
          const response = await fetch(path, {
            method: 'HEAD',
            cache: 'no-store',
          })
          return [
            path,
            {
              isOk: response.ok,
              isPage: (response.headers.get('content-type') ?? '').includes(
                'html',
              ),
            },
          ]
        }),
      ),
    paths,
  )
  // Each answer is kept for the parts after this one
  for (const [path, answer] of answers) {
    answersSoFar.set(path, answer)
  }
  return answersSoFar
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
      placesOn.set(
        withoutFinalSlash(path),
        (await readOpenPage(page, path)).places,
      )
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
      const read = await readOpenPage(page, address)
      placesOn.set(withoutFinalSlash(address), read.places)
      links.push(...read.links)
    }
    const answers = await answersTo(page, links)
    await readPlacesOnOtherPages(page, links, answers, placesOn)
    const deadLinks = deadLinksAmong(links, answers, placesOn)

    // Assert
    expect(part.addresses.length).toBeGreaterThan(0)
    expect(deadLinks).toEqual([])
  })
}

test('the build holds the pages that the links of the site lead to, from the home page to a specimen', () => {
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
