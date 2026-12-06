import type { ReactElement } from 'react'

import { CloseIcon } from '../shared/overlay-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'

import { isGroupStart, markDigits } from './chunking-model.ts'
import type { DigitMark, Form } from './chunking-model.ts'
import {
  MARK_GLYPH_CLASS,
  MARK_GROUP_GAP_CLASS,
  MARK_LABEL_CLASS,
  MARK_ROW_CLASS,
  MARK_SAW_CELL_CLASS,
  MARK_TYPED_CELL_CLASS,
  MARK_VERDICT_CLASS,
  STAGE_CLASS,
} from './class-names.ts'

/**
 * The mark of a verdict, drawn: a check for right in place and a cross for wrong, so that the verdict does not rely on
 * its colour and no machine's own glyph stands in the picture.
 *
 * The typed row of {@link Marks} and the sample of the marked state in the state key draw it.
 *
 * @param props - The verdict.
 * @returns The check or the cross.
 *
 * @example
 * ```tsx
 * <VerdictIcon verdict="right" />
 * ```
 */
export function VerdictIcon({
  verdict,
}: {
  readonly verdict: 'right' | 'wrong'
}): ReactElement {
  return verdict === 'right' ? (
    <CheckIcon className="size-4" />
  ) : (
    <CloseIcon className="size-4" />
  )
}

/** What {@link Marks} draws. */
interface MarksProps {
  /** The code the reader studied. */
  readonly code: string
  /** What the field held when Check was pressed. */
  readonly typedText: string
  /** How the code was shown: the rows leave the same gaps. */
  readonly form: Form
}

/** What {@link TypedCell} draws. */
interface TypedCellProps {
  /** The digit of the code and the digit typed at this place. */
  readonly mark: DigitMark
  /** The gap class that stands before the cell, or an empty string. */
  readonly gapClass: string
}

/**
 * One cell of the typed row: the digit the reader typed, and under it a glyph and a colour that say right in place or
 * wrong. A screen reader hears the digit and the verdict in words instead of the glyph.
 *
 * {@link Marks} draws twelve of them.
 *
 * @param props - The mark and the gap before it.
 * @returns The list item.
 *
 * @example
 * ```tsx
 * <TypedCell gapClass="" mark={{ expected: '4', typed: '4', isRight: true }} />
 * ```
 */
function TypedCell({ mark, gapClass }: TypedCellProps): ReactElement {
  const verdict = mark.isRight ? 'right' : 'wrong'
  return (
    <li
      className={`${MARK_TYPED_CELL_CLASS} ${MARK_VERDICT_CLASS[verdict]} ${gapClass}`}
      data-chunking-mark={verdict}
    >
      <span aria-hidden="true">{mark.typed ?? '–'}</span>
      <span aria-hidden="true" className={MARK_GLYPH_CLASS}>
        <VerdictIcon verdict={verdict} />
      </span>
      <span className="sr-only">
        {mark.typed ?? 'missing'}, {verdict}
      </span>
    </li>
  )
}

/**
 * The typed digits against the code, digit by digit: a row of the code, and under it a row of what was typed with a mark
 * for each digit, a check for right in place and a cross for wrong or missing. The mark is a glyph and a colour, never a
 * colour alone.
 *
 * {@link TrialPanel} draws it while the phase is `marked`.
 *
 * @param props - The code, the typed text and the form.
 * @returns The stage with the two rows.
 *
 * @example
 * ```tsx
 * <Marks code="407281936524" form="groups" typedText="4072 8193 6500" />
 * ```
 */
export function Marks({ code, typedText, form }: MarksProps): ReactElement {
  const marks = markDigits(code, typedText)
  // The gap that shows the groups the reader studied: the same before a cell in both rows
  const gapClassAt = (position: number): string =>
    isGroupStart(position, form) ? MARK_GROUP_GAP_CLASS : ''
  return (
    <div className={STAGE_CLASS} data-chunking-marks="">
      <p className={MARK_LABEL_CLASS}>You saw</p>
      <ol aria-label="You saw" className={MARK_ROW_CLASS}>
        {marks.map((mark, position) => (
          // A code has one cell for each place, so the place is the key
          <li
            className={`${MARK_SAW_CELL_CLASS} ${gapClassAt(position)}`}
            key={position}
          >
            {mark.expected}
          </li>
        ))}
      </ol>
      <p className={MARK_LABEL_CLASS}>You typed</p>
      <ol aria-label="You typed" className={MARK_ROW_CLASS}>
        {marks.map((mark, position) => (
          <TypedCell
            gapClass={gapClassAt(position)}
            key={position}
            mark={mark}
          />
        ))}
      </ol>
    </div>
  )
}
