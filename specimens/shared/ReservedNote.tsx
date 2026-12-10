import type { ReactElement } from 'react'

import { NOTE_LINE_CLASS } from './overlay-class-names.ts'

/** What {@link ReservedNote} draws. */
interface ReservedNoteProps {
  /** The sentence the line says now: empty before anything has happened. */
  readonly words: string
  /** Every sentence the line can ever say, so that the line keeps the room of the longest one at the width it has now. */
  readonly sentences: readonly string[]
  /** The id of the live line, for a link that leads to it; none by default. */
  readonly id?: string
}

/**
 * The line that says in words what the last press did (a live region), with the room of the longest sentence it can say
 * kept from the start. Every sentence lies in one cell of a grid, each invisible but laid out (its words are painted by
 * `content`, so the page holds no second copy of a sentence for a reader or a test to find), so the box is as tall as
 * the tallest at the width the page has now, at 342, 390, 768 and 1280px alike, and the first press that writes a
 * sentence moves nothing under it (`DESIGN.md`, "A press moves nothing under the pointer").
 *
 * The specimens that write a line under their controls draw it: the legal strip, the yes/no suggestion card, the promo
 * card and each row of the inline edit.
 *
 * @param props - The sentence now, every sentence the line can say, and an id for the live line.
 * @returns The live line over its invisible reserve.
 *
 * @example
 * ```tsx
 * <ReservedNote sentences={['Saved.', 'Could not save the page.']} words="" />
 * ```
 */
export function ReservedNote({
  words,
  sentences,
  id,
}: ReservedNoteProps): ReactElement {
  return (
    <div className="grid">
      {/* One invisible copy of each sentence: the grid cell is as tall as the tallest of them */}
      {sentences.map((sentence) => (
        <span
          aria-hidden="true"
          className="invisible col-start-1 row-start-1 min-h-6 text-sm before:content-[attr(data-sentence)]"
          data-sentence={sentence}
          key={sentence}
        />
      ))}
      <p
        className={`${NOTE_LINE_CLASS} col-start-1 row-start-1`}
        id={id}
        role="status"
      >
        {words}
      </p>
    </div>
  )
}
