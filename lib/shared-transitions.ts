/**
 * The titles two pages share, named for the browser's view transitions: an entry's title stands on its row of an
 * area's index and at the top of the entry's own page, and an area's title stands on its row of the home page and of
 * the Atlas and at the top of the area's index. A title that carries the same name on the page the reader leaves and
 * on the page they open moves from its place on the one to its place on the other (`theme.css` says how, under
 * `prefers-reduced-motion: no-preference`).
 *
 * A name may stand on one rendered element of a page only, so only the words of an index row (not its link, which has
 * to take a press while they move) and page titles carry these names;
 * the sidebar and the pager, which name the same entries, do not. A definition is not shared: its lines break
 * differently in a row and under a title, and two pictures of it would not lie on each other.
 */

/** The class of every shared part, which `theme.css` gives one duration and easing. */
const SHARED_CLASS = 'site-shared'

/** What carries a shared title: an entry, or one of the Atlas's areas. */
type TitleOwner = 'entry' | 'area'

/**
 * Names the title an entry or an area shares between its row on an index and its own page.
 *
 * The index lists and the entry page call it, so that both sides of a page change carry the same name.
 *
 * @param owner - Whether the title is an entry's or an area's.
 * @param id - The entry's or the area's id.
 * @returns The view-transition name.
 *
 * @example
 * ```ts
 * sharedTitleName('entry', 'drawer') // => 'entry-title-drawer'
 * sharedTitleName('area', 'components') // => 'area-title-components'
 * ```
 */
export function sharedTitleName(owner: TitleOwner, id: string): string {
  return `${owner}-title-${id}`
}

/**
 * Writes the inline style of an index row's title: the name it shares with the page it opens, and the shared class.
 *
 * The index lists call it for each row.
 *
 * @param name - The title's view-transition name.
 * @returns The value of the element's `style` attribute.
 *
 * @example
 * ```ts
 * sharedTitleStyle('entry-title-drawer')
 * // => 'view-transition-name: entry-title-drawer; view-transition-class: site-shared'
 * ```
 */
export function sharedTitleStyle(name: string): string {
  return `view-transition-name: ${name}; view-transition-class: ${SHARED_CLASS}`
}

/**
 * Writes the rule that names a page's own title, the one Blume renders (the article's `h1`). The title's box is made
 * as wide as its words, so that a row's small title grows into it without being stretched, and it does not take the
 * arrival of the page's other blocks: it moves in from the page the reader left.
 *
 * The entry page and an area's index call it and put the result in a `<style>` of their own.
 *
 * @param name - The title's view-transition name.
 * @returns The CSS rule.
 *
 * @example
 * ```ts
 * pageTitleStyles('area-title-components')
 * // => '#blume-content article > h1 { width: fit-content; animation: none; view-transition-name: area-title-components; view-transition-class: site-shared; }'
 * ```
 */
export function pageTitleStyles(name: string): string {
  return `#blume-content article > h1 { width: fit-content; animation: none; ${sharedTitleStyle(name)}; }`
}
