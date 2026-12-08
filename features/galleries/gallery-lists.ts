import { shownGalleries, shownPicks, siteOf } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { GALLERY_CATEGORY_LABELS } from '../../lib/schemas.ts'
import type { GalleryCategoryId } from '../../lib/schemas.ts'

/** One row of the Galleries page's list of galleries, in the shape the site's rows of links take. */
interface GalleryListRow {
  /** The words of the link: the gallery's name. */
  readonly title: string
  /** Where the row leads: the gallery's own address. */
  readonly address: string
  /** The line under the title: what the gallery holds. */
  readonly note: string
  /** The fact that stands under the note in the third grey: the site the gallery is on. */
  readonly meta: string
  /** The kind of gallery the row is, which the Galleries page's filter reads (`data-category`). */
  readonly category: GalleryCategoryId
  /** No name is shared with another page's title: a gallery's row leads out of the site. */
  readonly titleStyle: ''
  /** Further lines, each led by its label. */
  readonly details: readonly { readonly label: string; readonly text: string }[]
}

/**
 * The words above the list of galleries, which say where each row leads and whose words they are: every row leaves the
 * site, and the site holds no picture or sentence of the gallery's. They stand only above a list that holds a gallery.
 */
export const OPEN_A_GALLERY =
  'Each link leaves this site. What is written here is our own account of the gallery, and nothing of its own is copied.'

/**
 * The words above the list of picks, which name the step the list leads to: a row opens a kind of screen, with what to
 * look for in it. They stand only above a list that holds a pick.
 */
export const CHOOSE_A_PICK = 'Choose a kind of screen to see what to look for.'

/**
 * Lists the galleries as the rows of the Galleries page: each gallery's name as the link out, what it holds and, on a
 * line of its own, the site it is on (a line that joined the two with a dot began or ended a line on a phone), then what
 * it is good for and when to open it.
 *
 * `GalleryRows.astro` calls it while the Galleries page renders at build time, and the page's Markdown copy lists the
 * same galleries ({@link galleryListMarkdown}).
 *
 * @param catalog - The catalog.
 * @returns One row per gallery, in the order the page lists them; none while no gallery is listed.
 *
 * @example
 * ```ts
 * galleryListRows(catalog)[0]
 * // => { title: 'mui-storybook', address: 'https://github.com/laststance/mui-storybook', note: 'Running component stories', meta: 'github.com', category: 'components', titleStyle: '', details: [{ label: 'Good for', text: '…' }, { label: 'Open it when', text: '…' }] }
 * ```
 */
export function galleryListRows(catalog: Catalog): GalleryListRow[] {
  return shownGalleries(catalog).map((gallery) => ({
    title: gallery.name,
    address: gallery.url,
    note: gallery.kind,
    meta: siteOf(gallery.url),
    category: gallery.category,
    titleStyle: '',
    details: [
      { label: 'Good for', text: gallery.goodFor },
      { label: 'Open it when', text: gallery.openWhen },
    ],
  }))
}

/**
 * Lists the kinds of gallery the Galleries page's filter offers: those that at least one listed gallery is of, in the
 * order of the kinds ({@link GALLERY_CATEGORY_LABELS}), each with its name.
 *
 * `GalleryRows.astro` calls it while the Galleries page renders at build time, for the buttons above the list.
 *
 * @param catalog - The catalog.
 * @returns One button for each kind a gallery has; none while no gallery is listed.
 *
 * @example
 * ```ts
 * galleryKindFilters(catalog)[0] // => { id: 'screens-and-flows', label: 'Screens and flows' }
 * ```
 */
export function galleryKindFilters(
  catalog: Catalog,
): { readonly id: string; readonly label: string }[] {
  const galleries = shownGalleries(catalog)
  return Object.entries(GALLERY_CATEGORY_LABELS)
    .filter(([id]) => galleries.some((gallery) => gallery.category === id))
    .map(([id, label]) => ({ id, label }))
}

/** One pick as the Galleries page draws it: a tile of its key art and its title, which opens its page, and its sentence. */
interface PickTile {
  /** The pick's slug, which names its key art. */
  readonly id: string
  readonly title: string
  /** The pick's page. */
  readonly address: string
  /** The pick in one sentence, under the tile's title. */
  readonly description: string
}

/**
 * Lists the picks as the tiles of the Galleries page: each pick's key art and title in one link to its page, with the
 * pick in one sentence under it.
 *
 * `PickRows.astro` calls it while the Galleries page renders at build time, and the page's Markdown copy lists the same
 * picks ({@link pickListMarkdown}).
 *
 * @param catalog - The catalog.
 * @returns One tile per pick, by title; none while no pick is written.
 *
 * @example
 * ```ts
 * pickTiles(catalog)[0] // => { id: 'bento-layouts-on-a-phone', title: 'Bento layouts on a phone', address: '/galleries/picks/bento-layouts-on-a-phone', description: '…' }
 * ```
 */
export function pickTiles(catalog: Catalog): PickTile[] {
  return shownPicks(catalog).map((pick) => ({
    id: pick.id,
    title: pick.title,
    address: pick.address,
    description: pick.description,
  }))
}
