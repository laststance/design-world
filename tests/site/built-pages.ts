import { readdirSync } from 'node:fs'

/** The folder the review build writes its files into (`pnpm build:review`). */
const REVIEW_OUTPUT = new URL('../../.blume-review/dist/', import.meta.url)

/** A page's own file: the `index.html` of its folder, which its address leaves out. */
const FOLDER_PAGE = /(?:^|\/)index\.html$/u

/** The end of a page's file that stands beside its folder, as `404.html` does. */
const PAGE_END = /\.html$/u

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
