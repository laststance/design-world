import { REPOSITORY_URL } from '../../lib/site.ts'

/**
 * Builds the address that opens a new GitHub issue about a page, with the page's name in the title and its address
 * in the body, so that a reader who finds a problem can report it in two clicks.
 *
 * The entry page calls it while it renders, for its "Report a problem" link.
 *
 * @param page - The page's title and its address (absolute when the site has a base address).
 * @returns `https://github.com/laststance/design-world/issues/new` with `title` and `body` filled in, URL-encoded.
 *
 * @example
 * ```ts
 * reportProblemAddress({ title: 'Drawer', address: '/atlas/components/drawer' })
 * // => 'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20Drawer&body=Page%3A%20%2Fatlas%2Fcomponents%2Fdrawer%0A%0AWhat%20is%20wrong%3A%0A'
 * ```
 */
export function reportProblemAddress(page: {
  readonly title: string
  readonly address: string
}): string {
  const issueTitle = `Problem on ${page.title}`
  const issueBody = `Page: ${page.address}\n\nWhat is wrong:\n`
  return `${REPOSITORY_URL}/issues/new?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`
}
