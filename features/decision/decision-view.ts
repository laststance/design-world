import {
  absoluteAddress,
  comparedVariantsOf,
  decisionAtAddress,
  entryOnVariantAddress,
} from '../../lib/catalog.ts'
import type { Catalog, Decision } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { linkState } from '../../lib/link-state.ts'
import type { SourceSection } from '../entry/entry-view.ts'
import { reportProblemAddress } from '../entry/report-problem.ts'
import {
  firstScreenOf,
  firstScreenStyles,
} from '../entry/stage/first-screen-view.ts'
import type { FirstScreenView } from '../entry/stage/first-screen-view.ts'

/** One row of the table above the stage: a variant, and the condition that favours it. */
interface ChooseRow {
  readonly variantId: string
  /** The variant's title, as its tab on the stage reads. */
  readonly title: string
  readonly chooseWhen: string
}

/** One variant in the Prompt section: its Prompt with what its copy control says, and the way to its entry. */
interface DecisionPromptRow {
  readonly id: string
  readonly title: string
  /** The name of the entry the variant belongs to. */
  readonly entryTitle: string
  /** The entry's page, opened on this variant. */
  readonly entryAddress: string
  readonly prompt: string
  /** What the small "Copy" beside the Prompt copies, for its accessible name ("the Prompt for Push"). */
  readonly copyNameDetail: string
  /** What the live region says once it is copied. */
  readonly copiedAnnouncement: string
}

/** Everything a decision page shows, worked out before it renders. */
interface DecisionPageView {
  readonly decision: Decision
  /** How much there is to compare, read and check, each in words ("2 variants"). */
  readonly facts: readonly string[]
  /** The table above the stage: each variant with when to choose it, in the decision's order. */
  readonly chooseRows: readonly ChooseRow[]
  /** The stage with the variants compared, and beside it the Prompt, the checks and the copy control. */
  readonly firstScreen: FirstScreenView
  /** The rules that show the variant the address names. */
  readonly firstScreenStyles: string
  /** The sources to read, as a section. */
  readonly sourceSection: SourceSection
  readonly promptRows: readonly DecisionPromptRow[]
  /** "2 Prompts". */
  readonly promptCount: string
  /** "6 checks". */
  readonly checkCount: string
  /** Where "Report a problem" leads: a new issue with this page's address filled in. */
  readonly reportProblemAddress: string
}

/**
 * Works out what a decision page shows: the question and each variant with when to choose it, above the stage; the
 * stage with those variants, whose copy control copies the Prompt on show with the decision's checks; the sources,
 * each with where it stands with the owner; each variant's Prompt with the way to its entry; and the issue link.
 *
 * `DecisionPage.astro` calls it with the page's own address while the page renders.
 *
 * @param catalog - The catalog.
 * @param pageAddress - The address of the page the tag is on.
 * @param today - The day the sources' states are judged from: the build's moment.
 * @param siteUrl - The site's base address, or `null` while it has none; the issue then names the page's path.
 * @returns The page's view.
 * @throws When the page is no decision's: the tag belongs in a decision's file only.
 *
 * @example
 * ```ts
 * decisionPageView(loadCatalog(), '/decisions/drawer-over-or-beside', buildMomentOf(process.env), null).facts
 * // => ['2 variants', '5 sources', '6 checks']
 * ```
 */
export function decisionPageView(
  catalog: Catalog,
  pageAddress: string,
  today: Date,
  siteUrl: string | null,
): DecisionPageView {
  const decision = decisionAtAddress(catalog, pageAddress)
  // The tag belongs on a decision's page only
  if (!decision) {
    throw new Error(
      `<DecisionPage> is on ${pageAddress}, which is no decision’s page. It belongs in the files under content/decisions/ with type: decision.`,
    )
  }
  const compared = comparedVariantsOf(catalog, decision)
  const firstScreen = firstScreenOf({
    id: decision.id,
    title: decision.title,
    // A decision is shown with its variants only, so its first screen never falls back on a Prompt of its own
    prompt: '',
    checks: decision.checks,
    variants: compared,
  })
  const sourceCount = countWords(decision.read.length, 'source', 'sources')
  const checkCount = countWords(decision.checks.length, 'check', 'checks')
  return {
    decision,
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
      rows: decision.read.map((source) => ({
        ...source,
        state: linkState(source, today),
      })),
    },
    promptRows: compared.map(({ variant, entry }) => ({
      id: variant.id,
      title: variant.title,
      entryTitle: entry.title,
      entryAddress: entryOnVariantAddress(entry, variant.id),
      prompt: variant.prompt,
      copyNameDetail: `the Prompt for ${variant.title}`,
      copiedAnnouncement: `Copied the Prompt for ${variant.title}.`,
    })),
    promptCount: countWords(compared.length, 'Prompt', 'Prompts'),
    checkCount,
    reportProblemAddress: reportProblemAddress({
      title: decision.title,
      address: absoluteAddress(decision.address, siteUrl),
    }),
  }
}
