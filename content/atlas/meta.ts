import { liveAreas, loadCatalog } from '../../lib/catalog.ts'

/**
 * The Atlas's folder meta for Blume's page tree: its areas stand in the order every list of areas has
 * ({@link liveAreas}, which follows the order of the areas in lib/schemas.ts), where Blume would sort the folders by name (Accessibility first).
 * The meta says nothing of `collapsed`, so the Atlas follows the rule of every group of the tree: it is open when the
 * page on screen is in it, and closed otherwise. A page that is no part of the Atlas (About, a decision, an
 * exhibition) then opens on its own group and its own row, where an Atlas held open put fourteen areas, about 650px,
 * between the top of the tree and the reader's row. An area is closed unless the page on screen is in it.
 *
 * Blume calls it when it scans the content for the page tree, and again at each change under the dev server. Only the
 * areas that have an entry are named: an area with none has no folder in the tree (its index page is left out of the
 * build), and Blume warns about a name that orders nothing.
 *
 * @returns The folder's meta: the live areas' slugs in order.
 *
 * @example
 * ```ts
 * atlasFolderMeta() // => { pages: ['components', 'patterns', …] }
 * ```
 */
function atlasFolderMeta(): { readonly pages: string[] } {
  const areas = liveAreas(loadCatalog()).map((area) => area.id)
  return {
    pages: areas.length > 0 ? ['a-z', ...areas] : [],
  }
}

export default atlasFolderMeta
