import {
  specimenAddress,
  stillAddress,
  VARIANTS_ADDRESS,
} from '../../../lib/catalog.ts'
import type { Entry, Variant } from '../../../lib/catalog.ts'
import { countWords } from '../../../lib/count-words.ts'
import {
  narrowWindowOf,
  specimenWindowOf,
} from '../../../lib/specimen-window.ts'
import type { SpecimenWindow } from '../../../lib/specimen-window.ts'
import { trialChoiceOf } from '../../variant-files/variant-record.ts'
import type { TrialChoice } from '../../variant-files/variant-record.ts'

import { variantSelectionStyles } from './variant-selection.ts'

/** One variant as the stage shows it: everything it needs, worked out on the server. */
export interface StageVariantView {
  readonly id: string
  readonly title: string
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
  /** For a variant kept from a trial, whether the product chose it, which its tab says; `null` for any other. */
  readonly choice: TrialChoice | null
}

/**
 * What the first screen of an entry page or of a decision page shows: the stage (when there are variants) and
 * the side column with what the entry is used for and the checks.
 */
export interface FirstScreenView {
  /** The id of the entry or the decision, which the first screen's own ids begin with. */
  readonly subjectId: string
  /** The title of the entry or the decision, which names the stage. */
  readonly subjectTitle: string
  /** The variants on the stage, the default first; empty when there is none (no stage). */
  readonly variants: readonly StageVariantView[]
  /** What the entry is used for; `null` for a decision, which is no thing with a use. */
  readonly usedFor: string | null
  /** The checks, all of them: the first screen is the one place a page says them. */
  readonly checks: readonly string[]
  /** "4 checks". */
  readonly checkCount: string
  /**
   * The page that lists every variant of the site, which the stage's bar links ("All variants"). A stage has a variant
   * to show, so the page is live wherever there is a stage.
   */
  readonly allVariantsAddress: string
}

/**
 * Works out the still a phone's stage shows of a variant: its address and the window it was taken at.
 *
 * @param variant - The variant.
 * @returns The narrow still, or `null` for a variant that has none.
 */
function narrowStillOf(variant: Variant): StageVariantView['narrowStill'] {
  return variant.hasNarrowStill
    ? {
        address: stillAddress(variant.id, 'narrow'),
        window: narrowWindowOf(variant.platform),
      }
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
  /** What the entry is used for: an entry's own text. A decision has none. */
  readonly usedFor: string | null
  /** The checks that hold whichever variant is on the stage. */
  readonly checks: readonly string[]
  /** The variants, the default first, each with the entry it belongs to. */
  readonly variants: readonly {
    readonly entry: Pick<Entry, 'title'>
    readonly variant: Variant
  }[]
}

/**
 * Works out one variant as the stage shows it: its still and specimen addresses, its window and the words that name
 * it.
 *
 * @param entry - The variant's entry, which its still and its frame are named after.
 * @param variant - The variant.
 * @returns The variant's view.
 */
function stageVariantView(
  entry: Pick<Entry, 'title'>,
  variant: Variant,
): StageVariantView {
  return {
    id: variant.id,
    title: variant.title,
    stillAddress: variant.hasStill ? stillAddress(variant.id) : null,
    narrowStill: narrowStillOf(variant),
    stillDescription: `${entry.title}, the ${variant.title} variant, in its ${variant.stillState} state`,
    specimenAddress: specimenAddress(variant.id),
    frameTitle: `${entry.title}, the ${variant.title} variant, running`,
    accessibilityTree: variant.accessibilityTree,
    window: specimenWindowOf(variant.platform),
    movesByItself: variant.movesByItself,
    choice: trialChoiceOf(variant),
  }
}

/**
 * Works out a first screen: the stage's variants (every still, so that the server's HTML holds them all), what the
 * subject is used for, and all of its checks (a page says each check once, here).
 *
 * {@link firstScreenView} calls it for an entry, and the decision page's view for a decision.
 *
 * @param subject - Whose first screen it is, with its checks and its variants.
 * @returns The first screen's view.
 *
 * @example
 * ```ts
 * firstScreenOf({ id: 'drawer-over-or-beside', title: 'A drawer over the page or beside it?', usedFor: null, checks, variants })
 *   .checkCount // => '6 checks'
 * ```
 */
export function firstScreenOf(subject: FirstScreenSubject): FirstScreenView {
  const { checks } = subject
  return {
    subjectId: subject.id,
    subjectTitle: subject.title,
    variants: subject.variants.map(({ entry, variant }) =>
      stageVariantView(entry, variant),
    ),
    usedFor: subject.usedFor,
    checks,
    checkCount: countWords(checks.length, 'check', 'checks'),
    allVariantsAddress: VARIANTS_ADDRESS,
  }
}

/**
 * Works out the first screen of an entry page: the entry's variants on the stage, what it is used for, and its
 * checks ({@link firstScreenOf}).
 *
 * The entry page's view calls it while the page renders; the stage's island renders what it returns.
 *
 * @param entry - The entry.
 * @param variants - The entry's variants, in its order.
 * @returns The first screen's view.
 *
 * @example
 * ```ts
 * firstScreenView(drawer, [overlay, push, inline]).checkCount // => '4 checks'
 * ```
 */
export function firstScreenView(
  entry: Entry,
  variants: readonly Variant[],
): FirstScreenView {
  return firstScreenOf({
    id: entry.id,
    title: entry.title,
    usedFor: entry.usedFor,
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
