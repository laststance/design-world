import type { ReactElement } from 'react'

import { CAPTION_CLASS, REFUSAL_CLASS } from './class-names.ts'
import { captionOf } from './well-model.ts'
import type { Intake, Picture } from './well-model.ts'

/** What {@link WellNotes} draws. */
interface WellNotesProps {
  /** The picture the well shows, or `null`: the caption says what it is. */
  readonly picture: Picture | null
  /** What the well is doing with a file: a file that was turned away is written under the caption. */
  readonly intake: Intake
  /** The id the sentence of a refusal carries, which the well's input takes as part of its description. */
  readonly refusalId: string
}

/**
 * The lines under the well: a caption that says what the well holds (how the picture arrived, its name, its size in
 * pixels and its weight) and, after a file was turned away, a sentence that says why, led by an exclamation mark so that
 * the problem is never only a rose edge.
 *
 * The page draws it under the well.
 *
 * @param props - The picture, the intake and the id of the refusal's sentence.
 * @returns The caption and, when a file was turned away, the sentence.
 *
 * @example
 * ```tsx
 * <WellNotes intake={{ kind: 'idle' }} picture={null} refusalId="why" />
 * ```
 */
export function WellNotes({
  picture,
  intake,
  refusalId,
}: WellNotesProps): ReactElement {
  return (
    <>
      <p className={CAPTION_CLASS}>
        {picture === null ? 'No picture.' : captionOf(picture)}
      </p>
      {intake.kind === 'refused' ? (
        <p className={REFUSAL_CLASS} id={refusalId}>
          <span aria-hidden="true" className="font-bold">
            !
          </span>
          {intake.message}
        </p>
      ) : null}
    </>
  )
}
