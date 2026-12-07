import type { ReactElement } from 'react'

import { holdFigures } from '../shared/hold-figures.ts'

import { STATUS_PANEL_CLASS } from './class-names.ts'

/** What {@link CropHeader} draws. */
interface CropHeaderProps {
  /** The name of the cropper's state: Idle, Dragging, At the edge, Smallest size, Loading and so on. */
  readonly phaseName: string
  /** The sentence the live region says: what the last change did, then the crop it left. */
  readonly message: string
  /** The crop in numbers, for the eye, which is not a live region: it follows the box while a pointer drags it. */
  readonly numbers: string
  /** The id of the hidden sentence that the box and the corners take as their description. */
  readonly readoutId: string
  /** The crop said in one sentence, for that description. */
  readonly sentence: string
}

/**
 * The top of the specimen: its title, a sentence that says nothing is saved, and a status panel with the name of the
 * state, the live region that says each change in words (with the crop as x, y, width and height in pixels of the
 * source, and as a ratio), and the crop's numbers that follow the box while a pointer drags it.
 *
 * The panel keeps room for a long sentence, so that one that wraps does not push the stage away from a pointer that is
 * on it. The specimen draws it above the stage.
 *
 * @param props - The state's name, the message, the numbers, and the id and text of the description.
 * @returns The header and the status panel.
 *
 * @example
 * ```tsx
 * <CropHeader message="Ready." numbers="x 150 · y 100 · 900 × 600 px · 3:2" phaseName="Idle" readoutId="readout" sentence="Crop: x 150." />
 * ```
 */
export function CropHeader({
  phaseName,
  message,
  numbers,
  readoutId,
  sentence,
}: CropHeaderProps): ReactElement {
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-neutral-50">
          Crop the picture
        </h1>
        <p data-specimen-intro className="text-sm text-neutral-300">
          Nothing is saved: the picture is drawn by this page, and the result
          stays here.
        </p>
      </header>
      <div className={STATUS_PANEL_CLASS}>
        <p className="text-xs text-neutral-300">
          State:{' '}
          <strong className="font-semibold text-neutral-50" data-crop-phase="">
            {phaseName}
          </strong>
          <span
            aria-hidden="true"
            className="ml-3 tabular-nums"
            data-crop-numbers=""
          >
            {numbers}
          </span>
        </p>
        <p className="mt-1 text-sm text-neutral-100 tabular-nums" role="status">
          {/* Tabular figures are wider than the proportional ones, so each number keeps its unit on one line */}
          {holdFigures(message)}
        </p>
        <p hidden id={readoutId}>
          {sentence}
        </p>
      </div>
    </>
  )
}
