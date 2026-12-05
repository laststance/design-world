import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'

import { prefersReducedMotion } from '../shared/reduced-motion-query.ts'

import { FlipCard } from './FlipCard.tsx'
import type { Fold } from './FlipCard.tsx'

/** How long a fold lasts: the top flap falls in 300 ms and the bottom flap rises in the next 300 ms. */
export const FOLD_MS = 600

/**
 * One digit of the clock: a {@link FlipCard} that folds when its digit changes and only then. A digit that stays the
 * same stands still, so that on a running clock only the cards whose number changed move. A reader who asked for
 * reduced motion sees the new digit at once, with no fold.
 *
 * The timer draws one for each of its four digits.
 *
 * @param props - The digit the card shows.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <FlipDigit digit="3" />
 * ```
 */
export function FlipDigit({ digit }: { readonly digit: string }): ReactElement {
  const [lastDigit, setLastDigit] = useState(digit)
  const [fold, setFold] = useState<Fold | null>(null)
  // A digit that changed starts a fold from the one it was, unless the reader wants no motion
  if (digit !== lastDigit) {
    setLastDigit(digit)
    setFold(prefersReducedMotion() ? null : { from: lastDigit, to: digit })
  }
  // The fold is over after its two flaps have fallen, and the card is at rest on the new digit again
  useEffect(() => {
    // A card at rest has no fold to end
    if (fold === null) {
      return undefined
    }
    const timer = setTimeout(() => {
      setFold(null)
    }, FOLD_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [fold])
  return <FlipCard digit={digit} fold={fold} />
}
