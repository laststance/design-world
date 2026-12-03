import {
  buildCatalog,
  entryOnVariantAddress,
  specimenAddress,
  variantFileReviewHash,
} from '../lib/catalog.ts'
import type { Catalog, readCatalogFiles } from '../lib/catalog.ts'
import { linkState } from '../lib/link-state.ts'
import { useReviewHash } from '../lib/review-hash.ts'
import type { Source } from '../lib/schemas.ts'

/** The files of the project as the catalog's reader gives them ({@link readCatalogFiles}). */
export type ProjectFiles = ReturnType<typeof readCatalogFiles>

/** Why a link waits: nobody opened it yet, it changed since its review, or its review is over 180 days old. */
type LinkWaits = 'new' | 'changed' | 'stale'

/** One use of a source that waits for the owner: the link to open and what to look for there. */
export interface LinkItem {
  readonly kind: 'link'
  /** The hash of what a yes vouches for: the source's address and what the use looks for. */
  readonly reviewHash: string
  /** The page's file, from the project root. */
  readonly file: string
  /** The list of the page's frontmatter the use stands in, and its place there (0 is the first). */
  readonly list: 'read' | 'see'
  readonly index: number
  /** The page's title. */
  readonly page: string
  readonly source: Source
  readonly waits: LinkWaits
}

/** One variant that waits for the owner: the page to open it on, and what it promises. */
export interface VariantItem {
  readonly kind: 'variant'
  /** The hash of what a yes vouches for: the variant's own text and its own code. */
  readonly reviewHash: string
  /** The variant's file, from the project root. */
  readonly file: string
  readonly id: string
  readonly title: string
  /** The title of the variant's entry. */
  readonly entry: string
  /** The address of the entry's page with the variant on its stage. */
  readonly address: string
  /** The address of the bare page that runs the variant's specimen alone, which the accessibility check reads. */
  readonly specimen: string
  readonly prompt: string
  readonly keptBecause: string
  readonly credit: string
  /** Whether the variant rebuilds a design found elsewhere or tried in a session, and not one made for the site. */
  readonly isRebuild: boolean
  /** The checks of the variant's entry. */
  readonly checks: readonly string[]
  readonly waits: 'new' | 'changed'
}

/** One thing that waits for the owner's review. */
export type ReviewItem = LinkItem | VariantItem

/**
 * Names a review item as the helper's lines and its notes do: the file, and for a link its place in it.
 *
 * @param item - The item.
 * @returns The name, as `content/atlas/components/drawer.mdx, read[0]`.
 *
 * @example
 * ```ts
 * itemName({ kind: 'variant', file: 'variants/drawer/drawer--push.json', … }) // => 'variants/drawer/drawer--push.json'
 * ```
 */
export function itemName(item: ReviewItem): string {
  return item.kind === 'link'
    ? `${item.file}, ${item.list}[${item.index}]`
    : item.file
}

/**
 * Lists the uses of one list of a page that wait for the owner.
 *
 * @param page - The page's file, its title, and which list.
 * @param sources - The list's sources, in the order the page writes them.
 * @param today - The moment the review runs at.
 * @returns One item for each source that is not seen, in the list's order.
 */
function waitingLinks(
  page: {
    readonly file: string
    readonly title: string
    readonly list: 'read' | 'see'
  },
  sources: readonly Source[],
  today: Date,
): LinkItem[] {
  return sources.flatMap((source, index) => {
    const state = linkState(source, today).kind
    // A source the owner saw within the limit waits for nothing
    if (state === 'seen') {
      return []
    }
    const waits: LinkWaits =
      state === 'stale'
        ? 'stale'
        : source.changedSinceReview === true
          ? 'changed'
          : 'new'
    return [
      {
        kind: 'link',
        reviewHash: useReviewHash(source),
        file: page.file,
        list: page.list,
        index,
        page: page.title,
        source,
        waits,
      },
    ]
  })
}

/**
 * Lists the variants that wait for the owner: every draft, also one the owner checked whose text or code changed since.
 *
 * @param catalog - The catalog of the project.
 * @param files - The project's files, for each variant's own code.
 * @returns One item for each draft variant, in the catalog's order.
 */
function waitingVariants(catalog: Catalog, files: ProjectFiles): VariantItem[] {
  return catalog.variants.flatMap((variant) => {
    const entry = catalog.entries.find(({ id }) => id === variant.entry)
    const file = files.variantFiles.find(({ path }) => path === variant.file)
    // A checked variant waits for nothing (its entry and its file exist: the catalog was built from them)
    if (
      variant.status === 'checked' ||
      entry === undefined ||
      file === undefined
    ) {
      return []
    }
    return [
      {
        kind: 'variant',
        reviewHash: variantFileReviewHash(file),
        file: variant.file,
        id: variant.id,
        title: variant.title,
        entry: entry.title,
        address: entryOnVariantAddress(entry, variant.id),
        specimen: specimenAddress(variant.id),
        prompt: variant.prompt,
        keptBecause: variant.keptBecause,
        credit: variant.credit,
        isRebuild: variant.origin !== 'original',
        checks: entry.checks,
        waits: variant.changedSinceReview === true ? 'changed' : 'new',
      },
    ]
  })
}

/**
 * Lists what waits for the owner's review, one item at a time: every link nobody opened, that changed since its review
 * or whose review is over 180 days old, page by page (the entries, then the decisions), then every draft variant.
 *
 * The review session walks the list; the summary counts it.
 *
 * @param files - The project's files, as the catalog's reader gives them.
 * @param today - The moment the review runs at, for the age of each review.
 * @returns The items, links first.
 * @throws {@link CatalogError} when the content has a problem: nothing is reviewed until it is whole.
 *
 * @example
 * ```ts
 * waitingItems(readCatalogFiles(process.cwd()), new Date()).map((item) => item.kind)
 * // => ['link', 'link', …, 'variant', 'variant', …]
 * ```
 */
export function waitingItems(files: ProjectFiles, today: Date): ReviewItem[] {
  const catalog = buildCatalog({ ...files, showDrafts: true })
  const pages = [
    ...catalog.entries.flatMap((entry) => [
      { page: entry, list: 'read' as const, sources: entry.read },
      { page: entry, list: 'see' as const, sources: entry.see },
    ]),
    ...catalog.decisions.map((decision) => ({
      page: decision,
      list: 'read' as const,
      sources: decision.read,
    })),
  ]
  return [
    ...pages.flatMap(({ page, list, sources }) =>
      waitingLinks(
        { file: page.file, title: page.title, list },
        sources,
        today,
      ),
    ),
    ...waitingVariants(catalog, files),
  ]
}
