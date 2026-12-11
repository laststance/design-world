import { readdirSync } from 'node:fs'

/** The folder the build writes its files into (`pnpm build`). */
const REVIEW_OUTPUT = new URL('../../dist/', import.meta.url)

/** The folder of the page tree's fragments: the rows of each closed group, which Blume writes as partial pages. */
const PAGE_TREE_FRAGMENTS = 'blume-nav/'

/** A page's own file: the `index.html` of its folder, which its address leaves out. */
const FOLDER_PAGE = /(?:^|\/)index\.html$/u

/** The end of a page's file that stands beside its folder, as `404.html` does. */
const PAGE_END = /\.html$/u

/**
 * How many pages one test of a rule of every page opens. A test that opened every page alone was the longest of the
 * suite and grew with the build (252 seconds for the focus mark on 98 pages, while every other worker stood idle); ten
 * pages keep it under half a minute, and the tests of the parts run side by side on the workers and in CI's shards.
 */
const PAGES_PER_PART = 10

/**
 * Lists the address of every file of the build whose name ends as asked, so that a rule of every page or of
 * every copy covers a file from the build that first writes it. It reads the build's folder itself: the specs import
 * nothing that imports Blume.
 *
 * The tests of the rules that stand on every page take their pages, Markdown copies and JSON files from it.
 *
 * @param ending - The end of the files' names: `.html` for the pages, `.md` for their Markdown copies, `.json`.
 * @returns The addresses, sorted. A page's address leaves out `index.html` and `.html`.
 * @throws When the build holds no such file: the build is not there, or it wrote none.
 *
 * @example
 * ```ts
 * builtAddresses('.html') // => ['/', '/404', '/atlas', '/atlas/components', …, '/specimens/modal--confirm']
 * builtAddresses('.md') // => ['/atlas.md', '/atlas/components.md', …, '/licence.md']
 * ```
 */
export function builtAddresses(ending: '.html' | '.json' | '.md'): string[] {
  const addresses = readdirSync(REVIEW_OUTPUT, {
    recursive: true,
    encoding: 'utf8',
  })
    .filter((file) => file.endsWith(ending))
    // The rows of a closed group of the page tree are partials that a page fetches, no page a reader opens
    .filter((file) => !file.startsWith(PAGE_TREE_FRAGMENTS))
    .map((file) =>
      // A page is asked for by its folder, any other file by its name
      ending === '.html'
        ? `/${file.replace(FOLDER_PAGE, '').replace(PAGE_END, '')}`
        : `/${file}`,
    )
    .toSorted()
  // A rule that read no file would pass on a build that is not there
  if (addresses.length === 0) {
    throw new Error(
      `The build holds no file ending in ${ending}: run \`pnpm build\` first.`,
    )
  }
  return addresses
}

/**
 * The specimens whose own address arrives at rest (the variant file says `stillState: "closed"`) but whose open state
 * holds controls and words that a rule of every page must also measure: the menu of the donut chart, whose rows are 44px
 * under a finger, the save bar that a typed name raises, the habit log and the two TV screens after their presses. A
 * reader never meets them when only the page that arrives at rest is opened. Each `?state=open` address joins the pages
 * of the rules of every page ({@link withOpenStates}).
 */
const PAGES_WITH_AN_OPEN_STATE: readonly string[] = [
  '/specimens/donut-chart--palette-menu-with-ramps',
  '/specimens/unsaved-changes-guard--floating-save-bar',
  '/specimens/achievement-badge--habits',
  '/specimens/ten-foot-ui--remote',
  '/specimens/ten-foot-ui--pointer-touch',
]

/**
 * Adds the open states of {@link PAGES_WITH_AN_OPEN_STATE} to the pages a rule of every page reads: each of those pages
 * that the rule reads is read again as its `?state=open` address, in the same part order after the pages themselves.
 *
 * The specs of the rules that stand on every page (a finger's targets, overflow on a phone, feedback, the Tab walk, the
 * floor of text and a mouse's targets) call it on the pages they take from {@link builtAddresses}.
 *
 * @param addresses - The pages the rule reads, as {@link builtAddresses} lists them (a filtered list is fine).
 * @returns The same pages, then the open state of each page of them that has one.
 *
 * @example
 * ```ts
 * withOpenStates(['/specimens/button--states', '/specimens/donut-chart--palette-menu-with-ramps'])
 * // => ['/specimens/button--states', '/specimens/donut-chart--palette-menu-with-ramps', '/specimens/donut-chart--palette-menu-with-ramps?state=open']
 * ```
 */
export function withOpenStates(addresses: readonly string[]): string[] {
  return [
    ...addresses,
    ...PAGES_WITH_AN_OPEN_STATE.filter((address) =>
      addresses.includes(address),
    ).map((address) => `${address}?state=open`),
  ]
}

/**
 * Splits the build's pages into the parts that the tests of a rule of every page take: one test opens one part, so a
 * rule of every page is as many tests as the build has parts, and they run side by side.
 *
 * The parts hold the same number of pages, give or take one, and ten at the most unless a rule asks for fewer (the press
 * sweep reads each page in five states, and asks for five). A part that took ten pages and left the
 * rest to the last one made a part of one page whenever the build had 1071 pages: its test had the time of one page
 * (`MS_PER_PAGE`), which the load of a page and the rule's own work in Firefox did not fit, though the same pages fit in a
 * part of ten, where one slow page gives its time to the others.
 *
 * The specs of the rules that stand on every page call it as they are read, once for each rule.
 *
 * @param addresses - The pages the rule reads, in the build's order.
 * @param pagesPerPart - The most pages a part holds: {@link PAGES_PER_PART} unless the rule's work on a page is heavier.
 * @returns The parts in that order, each with the name its test bears and its pages.
 *
 * @example
 * ```ts
 * pagesInParts(builtAddresses('.html'))[1] // => { name: 'pages 11 to 20 of 284', addresses: ['/atlas/…', …] }
 * pagesInParts(oneAndTenPages).map(({ addresses }) => addresses.length) // => [6, 5] and no part of one page
 * ```
 */
export function pagesInParts(
  addresses: readonly string[],
  pagesPerPart: number = PAGES_PER_PART,
): { readonly name: string; readonly addresses: readonly string[] }[] {
  const partCount = Math.ceil(addresses.length / pagesPerPart)
  const smallestPart = Math.floor(addresses.length / partCount)
  const partsOfOneMore = addresses.length % partCount
  const parts: { name: string; addresses: readonly string[] }[] = []
  let first = 0
  // Each part takes the smallest size, and the first ones one page more, until the pages are dealt
  for (let index = 0; index < partCount; index += 1) {
    const size = smallestPart + (index < partsOfOneMore ? 1 : 0)
    const part = addresses.slice(first, first + size)
    parts.push({
      name: `pages ${String(first + 1)} to ${String(first + part.length)} of ${String(addresses.length)}`,
      addresses: part,
    })
    first += size
  }
  return parts
}
