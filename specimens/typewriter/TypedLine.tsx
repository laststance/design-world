import type { ReactElement } from 'react'

import {
  CARET_CLASS,
  CARET_SLOT_CLASS,
  RESERVE_CLASS,
  TYPED_CLASS,
} from './class-names.ts'

/** What {@link TypedLine} draws. */
interface TypedLineProps {
  /** The whole line that is being typed. */
  readonly line: string
  /** The text typed so far: the start of the line. */
  readonly typed: string
  /** Whether the caret blinks: it does while the typewriter waits. */
  readonly isBlinking: boolean
  /** Copies of every line to keep hidden under the typed one, so that the box keeps the height of the tallest. */
  readonly reserve?: readonly string[]
}

/**
 * The typed line: the characters typed so far, the caret, and the rest of the line hidden but laid out, so that a word
 * wraps where it will wrap once the line is whole and nothing jumps as the characters come. It is purely visual: the
 * headline hides it from assistive technology and gives them every line once, as text.
 *
 * The live line and the pinned samples of the state key both draw it, so that they cannot drift apart.
 *
 * @param props - The line, the typed text, whether the caret blinks, and the lines to reserve room for.
 * @returns The typed line.
 *
 * @example
 * ```tsx
 * <TypedLine isBlinking={false} line="Hello there" typed="Hell" />
 * ```
 */
export function TypedLine({
  line,
  typed,
  isBlinking,
  reserve = [],
}: TypedLineProps): ReactElement {
  return (
    <span aria-hidden="true" className="grid" data-typed-line="">
      {reserve.map((own) => (
        <span className={RESERVE_CLASS} key={own}>
          {own}
        </span>
      ))}
      <span className={TYPED_CLASS}>
        <span data-typed-text="">{typed}</span>
        <span className={CARET_SLOT_CLASS}>
          <span
            className={CARET_CLASS}
            data-blinking={String(isBlinking)}
            data-caret=""
          />
        </span>
        <span className="invisible">{line.slice(typed.length)}</span>
      </span>
    </span>
  )
}
