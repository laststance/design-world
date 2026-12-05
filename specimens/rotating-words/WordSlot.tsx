import type { ReactElement } from 'react'

import { SLOT_CLASS, WORD_CLASS } from './class-names.ts'
import { positionOf } from './rotation-model.ts'

/** What {@link WordSlot} draws. */
interface WordSlotProps {
  /** The words in play, in order. */
  readonly words: readonly string[]
  /** The index of the word on show. */
  readonly index: number
}

/**
 * The slot of the rotating word: every word of the list stacked in one grid cell, each at the place the rotation gives
 * it (on show, just gone above, or waiting below). The slot is as wide as the longest word, so the line does not wrap
 * differently from one word to the next, and it clips the word that slides through it.
 *
 * It is purely visual: the headline hides it from assistive technology and gives them the words once, as text.
 * The live headline and the pinned samples of the state key both draw it, so that they cannot drift apart.
 *
 * @param props - The words and the index of the word on show.
 * @returns The slot.
 *
 * @example
 * ```tsx
 * <WordSlot index={1} words={['cleaners', 'florists']} />
 * ```
 */
export function WordSlot({ words, index }: WordSlotProps): ReactElement {
  return (
    <span className={SLOT_CLASS} data-word-slot="">
      {words.map((word, wordIndex) => (
        <span
          className={WORD_CLASS}
          data-position={positionOf(wordIndex, index, words.length)}
          key={word}
        >
          {word}
        </span>
      ))}
    </span>
  )
}
