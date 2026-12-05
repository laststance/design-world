import { readdirSync } from 'node:fs'

/** The folder the review build writes its files into (`pnpm build:review`). */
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
 * Lists the address of every file of the review build whose name ends as asked, so that a rule of every page or of
 * every copy covers a file from the build that first writes it. It reads the build's folder itself: the specs import
 * nothing that imports Blume.
 *
 * The tests of the rules that stand on every page take their pages, Markdown copies and JSON files from it.
 *
 * @param ending - The end of the files' names: `.html` for the pages, `.md` for their Markdown copies, `.json`.
 * @returns The addresses, sorted. A page's address leaves out `index.html` and `.html`.
 * @throws When the build holds no such file: the review build is not there, or it wrote none.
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
      `The review build holds no file ending in ${ending}: run \`pnpm build:review\` first.`,
    )
  }
  return addresses
}

/**
 * Splits the build's pages into the parts that the tests of a rule of every page take: one test opens one part, so a
 * rule of every page is as many tests as the build has parts, and they run side by side.
 *
 * The specs of the rules that stand on every page call it as they are read, once for each rule.
 *
 * @param addresses - The pages the rule reads, in the build's order.
 * @returns The parts in that order, each with the name its test bears and its ten pages (the last part has the rest).
 *
 * @example
 * ```ts
 * pagesInParts(builtAddresses('.html'))[1] // => { name: 'pages 11 to 20 of 284', addresses: ['/atlas/…', …] }
 * ```
 */
export function pagesInParts(
  addresses: readonly string[],
): { readonly name: string; readonly addresses: readonly string[] }[] {
  const parts: { name: string; addresses: readonly string[] }[] = []
  // Each part takes the next ten pages; the last one takes what is left
  for (let first = 0; first < addresses.length; first += PAGES_PER_PART) {
    const part = addresses.slice(first, first + PAGES_PER_PART)
    parts.push({
      name: `pages ${String(first + 1)} to ${String(first + part.length)} of ${String(addresses.length)}`,
      addresses: part,
    })
  }
  return parts
}
