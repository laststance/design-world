import { z } from 'zod'

import { specimenAddress } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'

import { QA_SCOPE_BROWSERS, QA_SCOPES, qaAddresses } from './production-qa.ts'
import type { QaScope } from './production-qa.ts'

/**
 * What the plan of a production QA run knows of the commit's variants: where each one's specimen page is, which entry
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

/** What the plan of a production QA run knows of the commit's entries and variants. */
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

/** The plan a run of the production QA follows: the whole sitemap, or the pages a merge made worth a look. */
const QA_PLAN = z.strictObject({
  scope: z.enum(QA_SCOPES),
  addresses: z.array(z.string()),
})

/** The plan of a run of the production QA. */
export type QaPlan = z.infer<typeof QA_PLAN>

/**
 * Checks the text of a plan file against its schema.
 *
 * The runner calls it on the file the plan job of the workflow wrote.
 *
 * @param text - The file's JSON text.
 * @returns The plan.
 * @throws When the text is no JSON or does not have the shape of a plan.
 *
 * @example
 * ```ts
 * parseQaPlan('{"scope":"full","addresses":[]}').scope // => 'full'
 * ```
 */
export function parseQaPlan(text: string): QaPlan {
  const parsed = QA_PLAN.safeParse(JSON.parse(text))
  // A file of another shape is no plan: the job that wrote it did not finish
  if (!parsed.success) {
    throw new Error(`A QA plan file:\n${z.prettifyError(parsed.error)}`)
  }
  return parsed.data
}

/**
 * Says the scope of a run: its plan's, or the whole sitemap for a run that was given no plan (`pnpm qa:production` on a
 * machine, before a version).
 *
 * The runner calls it to choose its windows and engines, and the report to know which it expects
 * ({@link QA_SCOPE_BROWSERS}); each reads its plan file with {@link parseQaPlan}.
 *
 * @param plan - The run's plan, or `null`.
 * @returns The scope.
 *
 * @example
 * ```ts
 * scopeOf(null) // => 'full'
 * scopeOf({ scope: 'changed', addresses: ['/'] }) // => 'changed'
 * ```
 */
export function scopeOf(plan: QaPlan | null): QaScope {
  return plan?.scope ?? 'full'
}

/**
 * Writes the outputs the plan job hands the workflow (`GITHUB_OUTPUT`): the engines of the plan's scope, as JSON, which
 * the page jobs' matrix reads, so that the one table {@link QA_SCOPE_BROWSERS} decides which engines a run opens.
 *
 * `qa-plan.ts` calls it once it has written the plan.
 *
 * @param plan - The plan.
 * @returns The lines, each `name=value`, with a closing line break.
 *
 * @example
 * ```ts
 * planOutputs({ scope: 'changed', addresses: [] }) // => 'engines=["chromium"]\n'
 * ```
 */
export function planOutputs(plan: QaPlan): string {
  return `engines=${JSON.stringify(QA_SCOPE_BROWSERS[plan.scope].engines)}\n`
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
 * Lists the pages a merge changed, from the files of its pull request: the page of each content file, and for a file of
 * `variants/<entry>/` or of `specimens/<folder>/` the specimen pages of the variants it belongs to and their entries'
 * pages. A file that shapes every page (the theme, a component, a shared specimen file) names no page here: the fixed
 * sample ({@link fixedSample}) is where such a change is looked at.
 *
 * @param changedFiles - The paths of the pull request's files, from the project's root.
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
 * Picks the fixed sample every deploy is looked at through: each page of the sitemap that is no entry (the home page,
 * the indexes, the decisions, the licence), and for each area its first and its last entry, by page, with the specimen
 * pages of their variants. It stays the same size as the site grows by entries, and it holds one page of every type, so
 * that a change of the theme or of a shared component is seen on each of them.
 *
 * @param sitemap - The paths the deployed sitemap names.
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

/**
 * Makes the plan of a run: the whole sitemap when asked for the full scope (on a schedule, before a version), and
 * otherwise the pages the merge changed with the fixed sample, which is what ends in minutes on every deploy.
 *
 * The plan job of the Production QA workflow calls it.
 *
 * @param scope - `full` or `changed`.
 * @param changedFiles - The files of the merged pull request; none for a commit that came in with no pull request.
 * @param sitemap - The paths the deployed sitemap names.
 * @param catalog - What the plan knows of the commit.
 * @returns The plan; a full plan names no address, since each run reads the sitemap itself.
 *
 * @example
 * ```ts
 * buildPlan('changed', ['content/atlas/color/hue.mdx'], sitemap, catalog).addresses.includes('/atlas/color/hue') // => true
 * ```
 */
export function buildPlan(
  scope: QaScope,
  changedFiles: readonly string[],
  sitemap: readonly string[],
  catalog: PlanCatalog,
): QaPlan {
  // The whole sitemap needs no list: the run reads it
  if (scope === 'full') {
    return { scope, addresses: [] }
  }
  const known = new Set([
    ...sitemap,
    ...catalog.entries.map((entry) => entry.address),
    ...catalog.decisions,
    ...catalog.variants.map((variant) => variant.address),
  ])
  return {
    scope,
    addresses: [
      ...new Set([
        ...changedPages(changedFiles, catalog, known),
        ...fixedSample(sitemap, catalog),
      ]),
    ].toSorted(),
  }
}

/**
 * Says which addresses a run opens: the plan's, for a plan of the changed pages, and otherwise every address of the
 * sitemap and every specimen page.
 *
 * @param plan - The plan, or `null` when the run was given none.
 * @param sitemap - The paths the deployed sitemap names.
 * @param specimens - The paths of the specimen pages of the commit's variants.
 * @returns The addresses, sorted, each once.
 *
 * @example
 * ```ts
 * addressesOf(null, ['/b', '/a'], ['/specimens/x']) // => ['/a', '/b', '/specimens/x']
 * ```
 */
export function addressesOf(
  plan: QaPlan | null,
  sitemap: readonly string[],
  specimens: readonly string[],
): string[] {
  return plan?.scope === 'changed'
    ? qaAddresses(plan.addresses, [])
    : qaAddresses(sitemap, specimens)
}

/**
 * Reduces the catalog to what the plan of a run needs: each entry's area and page, each variant's specimen page, entry
 * and specimen folder, and each decision's page.
 *
 * The plan job calls it with the catalog of the commit it checked out.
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
