import {
  shownDecisions,
  shownEntries,
  shownPages,
  specimenAddress,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

import { HOSTED_BUILD_SITEMAP, readBuildSitemap } from './page-qa.ts'
import { changesWhatAPageShows } from './pull-request-qa.ts'

/**
 * What the plan of a review knows of the commit's variants: where each one's specimen page is, which entry
 * it belongs to (its id and its page) and which folder of `specimens/` holds its specimen.
 */
interface PlanVariant {
  /** The path of the variant's specimen page. */
  readonly address: string
  /** The id of the entry the variant belongs to. */
  readonly entryId: string
  /** The path of the entry's page. */
  readonly entryAddress: string
  /** The folder of `specimens/` that holds the variant's specimen (`drawer` for `drawer/Push.tsx`). */
  readonly folder: string
}

/** What the plan of a review knows of the commit's entries, variants and decisions. */
export interface PlanCatalog {
  /** Each entry's area and page. */
  readonly entries: readonly {
    readonly area: string
    readonly address: string
  }[]
  readonly variants: readonly PlanVariant[]
  /** The path of each decision's page. */
  readonly decisions: readonly string[]
}

/**
 * Names the page a file of `content/` makes: its path from `content/`, without `.mdx`, and without a closing index segment.
 *
 * @param file - A path from the project's root.
 * @returns The page's path, or `undefined` for a file that is no page of `content/`.
 *
 * @example
 * ```ts
 * pageOfContentFile('content/atlas/components/index.mdx') // => '/atlas/components'
 * pageOfContentFile('content/index.mdx') // => '/'
 * ```
 */
export function pageOfContentFile(file: string): string | undefined {
  const match = /^content\/(?<path>.+)\.mdx$/u.exec(file)
  // A file outside content/, or one that is no page, makes no page
  if (match?.groups === undefined) {
    return undefined
  }
  const path = String(match.groups.path).replace(/(?:^|\/)index$/u, '')
  return `/${path}`
}

/**
 * Lists the pages a change made, from its files: the page of each content file, and for a file of
 * `variants/<entry>/` or of `specimens/<folder>/` the specimen pages of the variants it belongs to and their entries'
 * pages. A file that shapes every page (the theme, a component, a shared specimen file) names no page here: the fixed
 * sample ({@link fixedSample}) is where such a change is looked at.
 *
 * {@link reviewPlan} calls it with the files a branch, or a fix of a version's round, changed.
 *
 * @param changedFiles - The paths of the changed files, from the project's root.
 * @param catalog - What the plan knows of the commit.
 * @param known - Every page the commit has, so that a file whose page is gone names no page.
 * @returns The pages, each once, sorted.
 *
 * @example
 * ```ts
 * changedPages(['specimens/drawer/Push.tsx'], catalog, known) // => ['/atlas/components/drawer', '/specimens/drawer--push']
 * ```
 */
export function changedPages(
  changedFiles: readonly string[],
  catalog: PlanCatalog,
  known: ReadonlySet<string>,
): string[] {
  const pages = changedFiles.flatMap((file) => {
    const ofContent = pageOfContentFile(file)
    const [folder, name] = file.split('/')
    const ofVariants = catalog.variants.filter(
      (variant) =>
        (folder === 'variants' && variant.entryId === name) ||
        (folder === 'specimens' && variant.folder === name),
    )
    return [
      ...(ofContent === undefined ? [] : [ofContent]),
      ...ofVariants.flatMap((variant) => [
        variant.address,
        variant.entryAddress,
      ]),
    ]
  })
  return [...new Set(pages)].filter((page) => known.has(page)).toSorted()
}

/**
 * Picks the fixed sample: each page of the sitemap that is no entry (the home page,
 * the indexes, the decisions, the licence), and for each area its first and its last entry, by page, with the specimen
 * pages of their variants. It stays the same size as the site grows by entries, and it holds one page of every type, so
 * that a change of the theme or of a shared component is seen on each of them.
 *
 * A version's round opens it ({@link versionRoundPages} of `release-gate.ts`), and so does the review of a branch whose
 * change shapes pages and names none ({@link reviewPlan}).
 *
 * @param sitemap - The paths the sitemap of a local hosted build names.
 * @param catalog - What the plan knows of the commit.
 * @returns The pages, each once, sorted.
 *
 * @example
 * ```ts
 * fixedSample(['/', '/atlas', '/atlas/color/hue'], catalog) // => ['/', '/atlas', '/atlas/color/hue', …]
 * ```
 */
export function fixedSample(
  sitemap: readonly string[],
  catalog: PlanCatalog,
): string[] {
  const entryPages = new Set(catalog.entries.map((entry) => entry.address))
  const areas = [...new Set(catalog.entries.map((entry) => entry.area))]
  const edges = areas.flatMap((area) => {
    const pages = catalog.entries
      .filter((entry) => entry.area === area)
      .map((entry) => entry.address)
      .toSorted()
    return [pages.at(0), pages.at(-1)].filter((page) => page !== undefined)
  })
  const specimens = catalog.variants
    .filter((variant) => edges.includes(variant.entryAddress))
    .map((variant) => variant.address)
  return [
    ...new Set([
      ...sitemap.filter((page) => !entryPages.has(page)),
      ...edges,
      ...specimens,
    ]),
  ].toSorted()
}

/** What the review of a change's pages asks for: whether it changes what a page shows, and the pages to open. */
interface ReviewPlan {
  /** The changed files that change what a page shows ({@link changesWhatAPageShows} of `pull-request-qa.ts`). */
  readonly showingFiles: readonly string[]
  /** The showing files that name no page of their own: they shape pages, so the fixed sample is opened too. */
  readonly sharedFiles: readonly string[]
  /** The pages to open at 390, 768 and 1280 px on a local build, each once, sorted. */
  readonly pages: readonly string[]
}

/**
 * Plans the review of a change's pages (`PR_CYCLE.md`, steps 4 and 8): the changed files that change what a page shows,
 * and the pages to open. A file names its own pages ({@link changedPages}); a file that shows and names none (the
 * theme, a component, a shared specimen file, a page that is gone) shapes pages it cannot name, so the fixed sample
 * ({@link fixedSample}) is opened too. A change whose files show nothing opens no page: `/design-review` is not needed.
 *
 * `pnpm qa:plan` calls it with the files a branch changed since `origin/main`, or since a round's commit for a fix of
 * the round.
 *
 * @param input - The changed files, the files of `lib/` a page is rendered from, the paths of the hosted build's
 * sitemap and what the plan knows of the commit.
 * @returns The showing files, the shared ones among them, and the pages.
 *
 * @example
 * ```ts
 * reviewPlan({ changedFiles: ['README.md'], renderingLibFiles, sitemap, catalog }).pages // => []
 * reviewPlan({ changedFiles: ['specimens/drawer/Push.tsx'], renderingLibFiles, sitemap, catalog }).pages // => ['/atlas/components/drawer', '/specimens/drawer--push', …]
 * ```
 */
export function reviewPlan(input: {
  readonly changedFiles: readonly string[]
  readonly renderingLibFiles: ReadonlySet<string>
  readonly sitemap: readonly string[]
  readonly catalog: PlanCatalog
}): ReviewPlan {
  const { changedFiles, renderingLibFiles, sitemap, catalog } = input
  const known = new Set([
    ...sitemap,
    ...catalog.entries.map((entry) => entry.address),
    ...catalog.decisions,
    ...catalog.variants.map((variant) => variant.address),
  ])
  const showingFiles = changedFiles.filter((file) =>
    changesWhatAPageShows([file], renderingLibFiles),
  )
  const sharedFiles = showingFiles.filter(
    (file) => changedPages([file], catalog, known).length === 0,
  )
  return {
    showingFiles,
    sharedFiles,
    pages: [
      ...new Set([
        ...changedPages(showingFiles, catalog, known),
        // A file that shapes pages and names none is looked at on one page of every type
        ...(sharedFiles.length > 0 ? fixedSample(sitemap, catalog) : []),
      ]),
    ].toSorted(),
  }
}

/** How many shared files the report names before it counts the rest. */
const SHARED_FILES_NAMED = 5

/**
 * Words the plan of a review for the command line: whether the change needs `/design-review`, why the fixed sample is
 * opened, and the pages, one to a line.
 *
 * `pnpm qa:plan` prints it.
 *
 * @param input - The plan, how many files changed, the base they changed since, and what is wrong with the hosted
 * build's sitemap ({@link readBuildSitemap} of `page-qa.ts`).
 * @returns The lines to print.
 *
 * @example
 * ```ts
 * reviewPlanReport({ review: { showingFiles: [], sharedFiles: [], pages: [] }, changedCount: 1, base: 'origin/main', sitemapProblems: [] })
 * // => ['1 file changed since origin/main, and none changes what a page shows: /plan-design-review and /design-review are not needed (PR_CYCLE.md, steps 2 and 4).']
 * ```
 */
export function reviewPlanReport(input: {
  readonly review: ReviewPlan
  readonly changedCount: number
  readonly base: string
  readonly sitemapProblems: readonly string[]
}): string[] {
  const { review, changedCount, base, sitemapProblems } = input
  const changed = `${changedCount} ${changedCount === 1 ? 'file' : 'files'} changed since ${base}`
  // A change that shows on no page needs no look at a page, and no sitemap
  if (review.showingFiles.length === 0) {
    return [
      `${changed}, and none changes what a page shows: /plan-design-review and /design-review are not needed (PR_CYCLE.md, steps 2 and 4).`,
    ]
  }
  const showing = `${review.showingFiles.length} of the ${changed} change what a page shows`
  // Without the hosted build's sitemap the pages cannot be listed
  if (sitemapProblems.length > 0) {
    return [`${showing}, and the pages cannot be listed:`, ...sitemapProblems]
  }
  const named = review.sharedFiles.slice(0, SHARED_FILES_NAMED).join(', ')
  const more = review.sharedFiles.length - SHARED_FILES_NAMED
  return [
    `${showing}: run /design-review on a local build at 390, 768 and 1280 px, on these ${review.pages.length} pages (PR_CYCLE.md, step 4).`,
    // A shared file is why the fixed sample stands among the pages
    ...(review.sharedFiles.length === 0
      ? []
      : [
          `${named}${more > 0 ? ` and ${more} more` : ''} shape pages and name none, so the fixed sample is among them.`,
        ]),
    ...review.pages,
  ]
}

/**
 * Reduces the catalog to what the plan of a review needs: each entry's area and page, each variant's specimen page,
 * entry and specimen folder, and each decision's page.
 *
 * `pnpm qa:plan` and `pnpm qa:release <N> --round` call it with the catalog of the checkout.
 *
 * @param catalog - The catalog.
 * @returns What the plan knows of the commit.
 *
 * @example
 * ```ts
 * planCatalogOf(catalog).variants[0]?.folder // => 'drawer'
 * ```
 */
export function planCatalogOf(catalog: Catalog): PlanCatalog {
  const entryAddress = new Map(
    catalog.entries.map((entry) => [entry.id, entry.address]),
  )
  return {
    entries: catalog.entries.map((entry) => ({
      area: entry.area,
      address: entry.address,
    })),
    variants: catalog.variants.flatMap((variant) => {
      const address = entryAddress.get(variant.entry)
      // A variant whose entry is not there has no page to show it on
      return address === undefined
        ? []
        : [
            {
              address: specimenAddress(variant.id),
              entryId: variant.entry,
              entryAddress: address,
              folder: variant.specimen.split('/')[0] ?? '',
            },
          ]
    }),
    decisions: catalog.decisions.map((decision) => decision.address),
  }
}

/**
 * Reads the sitemap of the checkout's local hosted build (`pnpm build:hosted`), held to every page the checkout
 * publishes (each shown entry, decision and page of `content/`), so that a build older than the checkout is named: the
 * list of pages that a review and Page QA open, never asked of the deployed site.
 *
 * `pnpm qa:plan`, `pnpm qa:release <N> --round` and Page QA's runner call it.
 *
 * @param catalog - The checkout's catalog.
 * @param file - The sitemap's path; the hosted build's ({@link HOSTED_BUILD_SITEMAP}) unless given.
 * @returns The sitemap's paths, and what is wrong with it ({@link readBuildSitemap}).
 *
 * @example
 * ```ts
 * hostedSitemapOf(loadCatalog()).problems // => []
 * ```
 */
export function hostedSitemapOf(
  catalog: Catalog,
  file: string = HOSTED_BUILD_SITEMAP,
): {
  paths: string[]
  problems: string[]
} {
  return readBuildSitemap(file, [
    ...shownEntries(catalog).map((entry) => entry.address),
    ...shownDecisions(catalog).map((decision) => decision.address),
    ...shownPages(catalog).map((page) => page.address),
  ])
}
