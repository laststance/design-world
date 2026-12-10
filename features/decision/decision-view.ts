import {
  absoluteAddress,
  comparedEntriesOf,
  comparedVariantsOf,
} from '../../lib/catalog.ts'
import type { Catalog, Decision } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import type { SourceSection } from '../entry/entry-view.ts'
import { reportProblemAddress } from '../entry/report-problem.ts'
import {
  firstScreenOf,
  firstScreenStyles,
} from '../entry/stage/first-screen-view.ts'
import type { FirstScreenView } from '../entry/stage/first-screen-view.ts'

import { decisionLayoutPageAt } from './article-layouts.ts'
import type { DecisionLayoutPage } from './article-layouts.ts'

/** One row of the table above the stage: a variant, and the condition that favours it. */
interface ChooseRow {
  readonly variantId: string
  /** The variant's title, as its tab on the stage reads. */
  readonly title: string
  readonly chooseWhen: string
}

/** One entry in the Used for section: its name, the way to it, and what it is used for. */
interface DecisionUsedForRow {
  readonly id: string
  readonly entryTitle: string
  /** The entry's page. */
  readonly entryAddress: string
  readonly usedFor: string
}

/** Everything a decision page shows, worked out before it renders. */
interface DecisionPageView {
  readonly decision: Decision
  /** How the page sets its article: the contents beside it, or its sections folded. */
  readonly layout: DecisionLayoutPage['layout']
  /** The switch between a page decision's layouts, a link to each; none for a decision with one layout. */
  readonly layoutLinks: DecisionLayoutPage['layoutLinks']
  /** How much there is to compare, read and check, each in words ("2 variants"). */
  readonly facts: readonly string[]
  /** The table above the stage: each variant with when to choose it, in the decision's order. */
  readonly chooseRows: readonly ChooseRow[]
  /** The stage with the variants compared, and beside it the checks. */
  readonly firstScreen: FirstScreenView
  /** The rules that show the variant the address names. */
  readonly firstScreenStyles: string
  /** The sources to read, as a section. */
  readonly sourceSection: SourceSection
  /** The entries the variants belong to, each once, with what it is used for. */
  readonly usedForRows: readonly DecisionUsedForRow[]
  /** "1 entry". */
  readonly usedForCount: string
  /** Where "Report a problem" leads: a new issue with this page's address filled in. */
  readonly reportProblemAddress: string
}

/**
 * Works out what a decision page shows: the question and each variant with when to choose it, above the stage; the
 * stage with those variants, beside the decision's checks; the sources; what each entry the variants belong to is
 * used for, with the way to it; and the issue link.
 *
 * `DecisionPage.astro` calls it with the page's own address while the page renders.
 *
 * @param catalog - The catalog.
 * @param pageAddress - The address of the page the tag is on.
 * @param siteUrl - The site's base address, or `null` while it has none; the issue then names the page's path.
 * @returns The page's view.
 * @throws When the page is no decision's: the tag belongs in a decision's file only.
 *
 * @example
 * ```ts
 * decisionPageView(loadCatalog(), '/decisions/drawer-over-or-beside', null).facts
 * // => ['2 variants', '5 sources', '6 checks']
 * ```
 */
export function decisionPageView(
  catalog: Catalog,
  pageAddress: string,
  siteUrl: string | null,
): DecisionPageView {
  const page = decisionLayoutPageAt(catalog, pageAddress)
  // The tag belongs on a decision's page only, at its own address or at one of its layouts'
  if (!page) {
    throw new Error(
      `<DecisionPage> is on ${pageAddress}, which is no decision's page. It belongs in the files under content/decisions/ with type: decision.`,
    )
  }
  const { decision } = page
  const compared = comparedVariantsOf(catalog, decision)
  const usedForEntries = comparedEntriesOf(catalog, decision)
  const firstScreen = firstScreenOf({
    id: decision.id,
    title: decision.title,
    // A decision is no thing with a use: the entries it compares say theirs lower on the page
    usedFor: null,
    checks: decision.checks,
    variants: compared,
  })
  const sourceCount = countWords(decision.read.length, 'source', 'sources')
  const checkCount = countWords(decision.checks.length, 'check', 'checks')
  return {
    decision,
    layout: page.layout,
    layoutLinks: page.layoutLinks,
    facts: [
      countWords(compared.length, 'variant', 'variants'),
      sourceCount,
      checkCount,
    ],
    chooseRows: compared.map(({ variant, chooseWhen }) => ({
      variantId: variant.id,
      title: variant.title,
      chooseWhen,
    })),
    firstScreen,
    firstScreenStyles: firstScreenStyles(firstScreen),
    sourceSection: {
      heading: 'Read',
      id: 'read',
      count: sourceCount,
      rows: decision.read,
    },
    usedForRows: usedForEntries.map((entry) => ({
      id: entry.id,
      entryTitle: entry.title,
      entryAddress: entry.address,
      usedFor: entry.usedFor,
    })),
    usedForCount: countWords(usedForEntries.length, 'entry', 'entries'),
    reportProblemAddress: reportProblemAddress({
      title: decision.title,
      address: absoluteAddress(page.address, siteUrl),
    }),
  }
}
