import type { CSSProperties, ReactElement } from 'react'

import {
  BOTTOM_DIGIT_CLASS,
  BOTTOM_FLAP_CLASS,
  BOTTOM_HALF_CLASS,
  CARD_CLASS,
  DIGIT_CLASS,
  HALF_CLASS,
  HINGE_CLASS,
  TOP_DIGIT_CLASS,
  TOP_FLAP_CLASS,
  TOP_HALF_CLASS,
} from './class-names.ts'

/**
 * The keyframes of a fold, written into the page once. The top flap falls from flat to edge-on, and the bottom flap
 * rises from edge-on to flat; the bottom one starts when the top one ends, which the classes' delay says. Only a class
 * behind `motion-safe:` names them.
 */
export const FOLD_KEYFRAMES = `
@keyframes flip-fold-top {
  from { transform: rotateX(0deg); }
  to { transform: rotateX(-90deg); }
}
@keyframes flip-fold-bottom {
  from { transform: rotateX(90deg); }
  to { transform: rotateX(0deg); }
}
`

/** The digits a card in the middle of a fold shows: the one it leaves and the one it goes to. */
export interface Fold {
  /** The digit the card shows before the fold; its top half falls away. */
  readonly from: string
  /** The digit the card shows after the fold; its bottom half falls into place. */
  readonly to: string
}

/** What {@link FlipCard} draws. */
interface FlipCardProps {
  /** The digit of a card at rest, or the digit it goes to while it folds. */
  readonly digit: string
  /** The fold in progress, or `null` for a card at rest. */
  readonly fold: Fold | null
  /**
   * Whether the fold is held still halfway, for a sample of the key: the top flap stands at 45 degrees and the bottom
   * one is still edge-on, with no animation running.
   */
  readonly isFrozen?: boolean
}

/** The tilts of a held fold, as the animation passes through them at the middle of the top flap's fall. */
const FROZEN_TOP_FLAP: CSSProperties = {
  transform: 'rotateX(-45deg)',
  animation: 'none',
}
const FROZEN_BOTTOM_FLAP: CSSProperties = {
  transform: 'rotateX(90deg)',
  animation: 'none',
}

/**
 * One half of a card: a box that shows the top or the bottom half of a digit. The digit is a box as tall as the whole
 * card with the glyph in its middle, and the half clips it, so that both halves of a glyph line up at the hinge and
 * no glyph is ever cut anywhere else.
 *
 * @param props - Which half, the digit, the classes of a flap if it is one and its held tilt if it is held.
 * @returns The half.
 */
function Half({
  half,
  digit,
  flapClass = '',
  style,
}: {
  readonly half: 'top' | 'bottom'
  readonly digit: string
  readonly flapClass?: string
  readonly style?: CSSProperties
}): ReactElement {
  const isTop = half === 'top'
  return (
    <span
      className={`${HALF_CLASS} ${isTop ? TOP_HALF_CLASS : BOTTOM_HALF_CLASS} ${flapClass}`}
      style={style}
    >
      <span
        className={`${DIGIT_CLASS} ${isTop ? TOP_DIGIT_CLASS : BOTTOM_DIGIT_CLASS}`}
      >
        {digit}
      </span>
    </span>
  )
}

/**
 * One card of the clock: a top half and a bottom half that share one hinge across the middle. At rest both halves show
 * the same digit. In a fold the halves behind show the new digit above and the old digit below, the old top half falls
 * forward over the new top, and then the new bottom half falls into place over the old bottom.
 *
 * The clock's digits draw it for each card, and the state key draws it again with the fold held.
 *
 * @param props - The digit, the fold in progress and whether it is held still.
 * @returns The card, hidden from assistive technology: the timer's own text is what a screen reader finds.
 *
 * @example
 * ```tsx
 * <FlipCard digit="4" fold={{ from: '5', to: '4' }} />
 * ```
 */
export function FlipCard({
  digit,
  fold,
  isFrozen = false,
}: FlipCardProps): ReactElement {
  return (
    <span aria-hidden="true" className={CARD_CLASS} data-card={digit}>
      <Half digit={fold?.to ?? digit} half="top" />
      <Half digit={fold?.from ?? digit} half="bottom" />
      {fold === null ? null : (
        <>
          <Half
            digit={fold.from}
            flapClass={TOP_FLAP_CLASS}
            half="top"
            style={isFrozen ? FROZEN_TOP_FLAP : undefined}
          />
          <Half
            digit={fold.to}
            flapClass={BOTTOM_FLAP_CLASS}
            half="bottom"
            style={isFrozen ? FROZEN_BOTTOM_FLAP : undefined}
          />
        </>
      )}
      <span className={HINGE_CLASS} />
    </span>
  )
}
