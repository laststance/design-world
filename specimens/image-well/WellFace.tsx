import type { ReactElement } from 'react'

import {
  EMPTY_FACE_CLASS,
  PICTURE_CLASS,
  SHEET_CLASS,
  SPINNER_CLASS,
} from './class-names.ts'
import type { Picture, WellPhase } from './well-model.ts'

/** What {@link WellFace} draws. */
interface WellFaceProps {
  /** What the well is showing. */
  readonly phase: WellPhase
  /** The picture under the face: shown while the phase has one, and under the sheet of a drag or a read. */
  readonly picture: Picture | null
}

/**
 * The inside of the well: the picture, or the empty well's icon and words, and a sheet over it while a drag of files is
 * over the well (Drop to use this picture) or a file is being read (Reading). The real well and the samples of the state
 * key both draw it, so that a sample cannot drift from the well.
 *
 * @param props - The phase and the picture.
 * @returns The face's layers, hidden from assistive technology: the file input beside it carries the words.
 *
 * @example
 * ```tsx
 * <WellFace phase="empty" picture={null} />
 * ```
 */
export function WellFace({ phase, picture }: WellFaceProps): ReactElement {
  return (
    <div aria-hidden="true" className="size-full">
      {picture === null ? (
        <div className={EMPTY_FACE_CLASS}>
          <svg
            className="size-10 text-neutral-400"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            viewBox="0 0 24 24"
          >
            <rect height="16" rx="2" width="18" x="3" y="4" />
            <circle cx="9" cy="10" r="1.5" />
            <path d="m3 17 5-5 4 4 3-3 6 6" />
          </svg>
          <span>No picture</span>
          <span className="text-xs text-neutral-400">
            Drop, paste or press Enter
          </span>
        </div>
      ) : (
        <img
          alt=""
          className={PICTURE_CLASS}
          draggable={false}
          src={picture.url}
        />
      )}
      {phase === 'over' ? (
        <div className={SHEET_CLASS}>
          <span>Drop to use this picture</span>
        </div>
      ) : null}
      {phase === 'loading' ? (
        <div className={SHEET_CLASS}>
          <span className={SPINNER_CLASS} />
          <span>Reading the file</span>
        </div>
      ) : null}
    </div>
  )
}
