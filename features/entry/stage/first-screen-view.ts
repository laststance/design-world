import { specimenAddress, stillAddress } from '../../../lib/catalog.ts'
import type { Entry, Variant } from '../../../lib/catalog.ts'
import { countWords } from '../../../lib/count-words.ts'
import {
  narrowWindowOf,
  specimenWindowOf,
} from '../../../lib/specimen-window.ts'
import type { SpecimenWindow } from '../../../lib/specimen-window.ts'

import { promptCopyLabel, promptCopyText } from './copy-text.ts'
import { variantSelectionStyles } from './variant-selection.ts'

/** How many checks the first screen lists before it links the rest. */
const CHECKS_SHOWN = 5

/** The anchor of the page's Check section, where "n more" leads. */
const CHECK_SECTION_ADDRESS = '#check'

/** One variant as the stage shows it: everything it needs, worked out on the server. */
export interface StageVariantView {
  readonly id: string
  readonly title: string
  readonly credit: string
  readonly keptBecause: string
  /** The variant's Prompt. */
  readonly prompt: string
  /** "Copy prompt for Overlay + 4 checks". */
  readonly copyLabel: string
  /** The Prompt and the entry's checks, as the copy control puts them on the clipboard. */
  readonly copyText: string
  /** What the live region says once they are copied. */
  readonly copiedAnnouncement: string
  /** The still's address, or `null` while the variant has no still. */
  readonly stillAddress: string | null
  /** The address of the still for a phone's stage, or `null` for a variant that has none. */
  readonly narrowStill: {
    readonly address: string
    readonly window: SpecimenWindow
  } | null
  /** The still's text alternative. */
  readonly stillDescription: string
  /** The specimen page's address. */
  readonly specimenAddress: string
  /** The frame's title, which names the variant. */
  readonly frameTitle: string
  /** The committed accessibility tree, or `null` while it has none. */
  readonly accessibilityTree: string | null
  /** The window the variant runs in. */
  readonly window: SpecimenWindow
  readonly movesByItself: boolean
}

/**
 * What the first screen of an entry page or of a decision page shows: the stage (when the build shows variants) and
 * the Prompt panel.
 */
export interface FirstScreenView {
  /** The id of the entry or the decision, which the first screen's own ids begin with. */
  readonly subjectId: string
  /** The title of the entry or the decision, which names the stage. */
  readonly subjectTitle: string
  /** The variants on the stage, the default first; empty when the build shows none (no stage). */
  readonly variants: readonly StageVariantView[]
  /** The entry's own Prompt, shown when no variant is. */
  readonly prompt: string
  /** "Copy prompt + 4 checks", for an entry without a shown variant. */
  readonly copyLabel: string
  readonly copyText: string
  readonly copiedAnnouncement: string
  /** The checks the first screen lists: all of them up to five, else the first five. */
  readonly checks: readonly string[]
  /** "4 checks". */
  readonly checkCount: string
  /** "2 more", linking the Check section, when the entry has six checks or more; else `null`. */
  readonly moreChecks: string | null
  /** Where "n more" leads. */
  readonly checksAddress: string
}

/**
 * Works out the still a phone's stage shows of a variant: its address and the window it was taken at.
 *
 * @param variant - The variant.
 * @returns The narrow still, or `null` for a variant that has none.
 */
function narrowStillOf(variant: Variant): StageVariantView['narrowStill'] {
  const window = narrowWindowOf(variant.platform)
  return window !== null && variant.hasNarrowStill
    ? { address: stillAddress(variant.id, 'narrow'), window }
    : null
}

/**
 * Whose first screen it is: an entry with its own variants, or a decision with the variants it compares.
 */
interface FirstScreenSubject {
  /** The id of the entry or the decision. */
  readonly id: string
  /** Its title. */
  readonly title: string
  /** The Prompt shown when the build shows no variant: an entry's own. A decision is shown with its variants only. */
  readonly prompt: string
  /** The checks that hold whichever variant is on the stage. */
  readonly checks: readonly string[]
  /** The variants the build shows, the default first, each with the entry it belongs to. */
  readonly variants: readonly {
    readonly entry: Pick<Entry, 'title'>
    readonly variant: Variant
  }[]
}

/**
 * Works out one variant as the stage shows it: its copy label and text, its still and specimen addresses, its
 * window and the words that name it.
 *
 * @param entry - The variant's entry, which its still and its frame are named after.
 * @param variant - The variant.
 * @param checks - The checks the copy control puts on the clipboard with the variant's Prompt.
 * @returns The variant's view.
 */
function stageVariantView(
  entry: Pick<Entry, 'title'>,
  variant: Variant,
  checks: readonly string[],
): StageVariantView {
  const checkCount = countWords(checks.length, 'check', 'checks')
  return {
    id: variant.id,
    title: variant.title,
    credit: variant.credit,
    keptBecause: variant.keptBecause,
    prompt: variant.prompt,
    copyLabel: promptCopyLabel(variant.title, checks.length),
    copyText: promptCopyText(variant.prompt, checks),
    copiedAnnouncement: `Copied the Prompt for ${variant.title} and ${checkCount}.`,
    stillAddress: variant.hasStill ? stillAddress(variant.id) : null,
    narrowStill: narrowStillOf(variant),
    stillDescription: `${entry.title}, the ${variant.title} variant, in its ${variant.stillState} state`,
    specimenAddress: specimenAddress(variant.id),
    frameTitle: `${entry.title}, the ${variant.title} variant, running`,
    accessibilityTree: variant.accessibilityTree,
    window: specimenWindowOf(variant.platform),
    movesByItself: variant.movesByItself,
  }
}

/**
 * Works out a first screen: the stage's variants (every still, Prompt and label, so that the server's HTML holds
 * them all), the subject's own Prompt for one without a shown variant, and the checks, the first five of six or more
 * with a link to the rest.
 *
 * {@link firstScreenView} calls it for an entry, and the decision page's view for a decision.
 *
 * @param subject - Whose first screen it is, with its checks and the variants the build shows.
 * @returns The first screen's view.
 *
 * @example
 * ```ts
 * firstScreenOf({ id: 'drawer-over-or-beside', title: 'A drawer over the page or beside it?', prompt: '', checks, variants })
 *   .variants[0]?.copyLabel // => 'Copy prompt for Overlay + 6 checks'
 * ```
 */
export function firstScreenOf(subject: FirstScreenSubject): FirstScreenView {
  const { checks } = subject
  const checkCount = countWords(checks.length, 'check', 'checks')
  // Six checks or more: the first five, and a link to the rest
  const hiddenCheckCount =
    checks.length > CHECKS_SHOWN ? checks.length - CHECKS_SHOWN : 0
  return {
    subjectId: subject.id,
    subjectTitle: subject.title,
    variants: subject.variants.map(({ entry, variant }) =>
      stageVariantView(entry, variant, checks),
    ),
    prompt: subject.prompt,
    copyLabel: promptCopyLabel(null, checks.length),
    copyText: promptCopyText(subject.prompt, checks),
    copiedAnnouncement: `Copied the Prompt and ${checkCount}.`,
    checks: checks.slice(0, CHECKS_SHOWN),
    checkCount,
    moreChecks: hiddenCheckCount > 0 ? `${hiddenCheckCount} more` : null,
    checksAddress: CHECK_SECTION_ADDRESS,
  }
}

/**
 * Works out the first screen of an entry page: the entry's variants on the stage, its own Prompt for an entry
 * without a shown variant, and its checks ({@link firstScreenOf}).
 *
 * The entry page's view calls it while the page renders; the stage's island renders what it returns.
 *
 * @param entry - The entry.
 * @param variants - The variants the build shows, in the entry's order.
 * @returns The first screen's view.
 *
 * @example
 * ```ts
 * firstScreenView(drawer, [overlay, push, inline]).variants[0]?.copyLabel // => 'Copy prompt for Overlay + 4 checks'
 * ```
 */
export function firstScreenView(
  entry: Entry,
  variants: readonly Variant[],
): FirstScreenView {
  return firstScreenOf({
    id: entry.id,
    title: entry.title,
    prompt: entry.prompt,
    checks: entry.checks,
    variants: variants.map((variant) => ({ entry, variant })),
  })
}

/**
 * Writes the rules that show the variant the address names on the first screen, for the `<style>` the first screen
 * puts before the stage.
 *
 * The entry page's view calls it while the page renders.
 *
 * @param view - The first screen's view.
 * @returns The CSS, or an empty string without variants.
 *
 * @example
 * ```ts
 * firstScreenStyles(firstScreenView(drawer, [overlay, push])).includes('drawer--push') // => true
 * ```
 */
export function firstScreenStyles(view: FirstScreenView): string {
  return variantSelectionStyles(
    view.variants.map((variant) => ({
      id: variant.id,
      window: variant.window,
    })),
  )
}
