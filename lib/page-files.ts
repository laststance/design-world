/**
 * Tells whether a file under the content root is a page Blume builds: Markdown or MDX, with no part of its path
 * starting with `_` or `.` (Blume's own exclusions, which keep partials and hidden files out of the site).
 *
 * The catalog reads only such files, and the readers apart from it (the sample of a partly published site and the
 * production tests, through {@link entryPlaceOf}) take an entry only from such a file, so that all of them agree on
 * what a page is.
 *
 * @param relativePath - A path relative to the content root, with forward slashes.
 * @returns Whether Blume reads the file as a page.
 *
 * @example
 * ```ts
 * isPageFile('atlas/components/drawer.mdx') // => true
 * isPageFile('atlas/components/_notes.mdx') // => false
 * ```
 */
export function isPageFile(relativePath: string): boolean {
  return (
    /\.mdx?$/u.test(relativePath) &&
    relativePath
      .split('/')
      .every((part) => !part.startsWith('_') && !part.startsWith('.'))
  )
}
