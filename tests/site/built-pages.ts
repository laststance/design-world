import { readdirSync } from 'node:fs'

import { shardOfTestAt } from '../../lib/e2e-shard.ts'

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
 * under a finger, the save bar that a typed name raises, the habit log and the two TV screens after their presses, and
 * the open Edit menu, which ended through the words of its last row at the stage's foot (#845). A
 * reader never meets them when only the page that arrives at rest is opened. Each `?state=open` address joins the pages
 * of the rules of every page ({@link withOpenStates}).
 */
const PAGES_WITH_AN_OPEN_STATE: readonly string[] = [
  '/specimens/donut-chart--palette-menu-with-ramps',
  '/specimens/unsaved-changes-guard--floating-save-bar',
  '/specimens/achievement-badge--habits',
  '/specimens/ten-foot-ui--remote',
  '/specimens/ten-foot-ui--pointer-touch',
  '/specimens/menu--edit',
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

/**
 * Deals the build's pages out to the parts of a sweep one by one, as the shard reporter deals the tests out to CI's
 * jobs, so that each part holds pages from every section of the build and no part is a run of one heavy entry's pages.
 *
 * It exists because a page's measure costs what its targets and their hit tests cost, and the pages of one kind lie
 * side by side in the build's order: at 1024 px every entry of the Components area shows the page tree's largest group
 * (some 240 targets), and the area's index has 196 rows whose positioned links make each hit test cost six to nine
 * times as much as on an entry. The ten pages from the index on took 45.2 s against 15.2 s for the mean part in WebKit
 * (the iPhone project at 1024 px, on a loaded development machine) and ran out of their 80 s on CI's iPhone (#644).
 * Dealt out, the part that holds the index took 22.4 s and no other more than 14.1 s, and on CI's iPhone at 2 workers
 * 32.0 s. Each part keeps its number of pages ({@link pagesInParts}), and with it its time. The touch sweep, the press
 * sweep and the feedback walk deal their parts this way: the tea shelf's five pages stood in one part of the press sweep
 * (150s of its 200s), and ten pages of one area took 300s in one part of the feedback walk (#657).
 *
 * @param addresses - The pages the sweep reads, in the build's order.
 * @param pagesPerPart - The most pages a part holds, as for {@link pagesInParts}.
 * @returns The parts, each with the name its test bears and its pages in the build's order.
 *
 * @example
 * ```ts
 * pagesDealtOut(withOpenStates(builtAddresses('.html')))[8].name // => 'part 9 of 116: pages 9, 125, 241 … 1053 of 1155'
 * ```
 */
export function pagesDealtOut(
  addresses: readonly string[],
  pagesPerPart: number = PAGES_PER_PART,
): { readonly name: string; readonly addresses: readonly string[] }[] {
  const partCount = pagesInParts(addresses, pagesPerPart).length
  return Array.from({ length: partCount }, (_unused, index) => {
    const part = index + 1
    // Each page whose place falls to this part, with its place from 1
    const dealt = addresses.flatMap((address, place) =>
      shardOfTestAt(place, partCount) === part
        ? [{ address, place: place + 1 }]
        : [],
    )
    const places = dealt.map(({ place }) => place)
    return {
      name: `part ${String(part)} of ${String(partCount)}: pages ${places.slice(0, 3).join(', ')} … ${String(places.at(-1))} of ${String(addresses.length)}`,
      addresses: dealt.map(({ address }) => address),
    }
  })
}
