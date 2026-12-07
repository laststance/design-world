import type { ReactElement } from 'react'

import { CONTRAST_ROW_CLASS, CONTRAST_SAMPLE_CLASS } from './class-names.ts'
import { contrastRows } from './picker-model.ts'

/** What {@link ContrastNote} draws. */
interface ContrastNoteProps {
  /** The colour as hex text: the background the text is measured on. */
  readonly hex: string
}

/**
 * The contrast note: how white text and how black text read on the colour, as the ratio and in words (Passes AA, Large
 * text only, Fails). Each line has a sample of the text on the colour and the figure, so that the grade is never only a
 * colour or only a number.
 *
 * The picker specimen draws it under the swatches; it follows every move of the thumbs.
 *
 * @param props - The colour as hex text.
 * @returns The list of the two lines.
 *
 * @example
 * ```tsx
 * <ContrastNote hex="#2f7ed8" />
 * ```
 */
export function ContrastNote({ hex }: ContrastNoteProps): ReactElement {
  return (
    <ul
      aria-label="Contrast of text on this colour"
      className="flex flex-col gap-2"
    >
      {contrastRows(hex).map((row) => (
        <li className={CONTRAST_ROW_CLASS} key={row.label}>
          <span
            aria-hidden="true"
            className={CONTRAST_SAMPLE_CLASS}
            style={{ backgroundColor: hex, color: row.ink }}
          >
            Aa
          </span>
          <span className="tabular-nums">
            {row.label}: {row.ratio} to 1. {row.grade}.
          </span>
        </li>
      ))}
    </ul>
  )
}
