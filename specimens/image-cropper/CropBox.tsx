import { useEffect, useId, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { KEYS_HELP_CLASS, LAYOUT_CLASS } from './class-names.ts'
import { frameOf } from './crop-geometry.ts'
import {
  PHASE_NAMES,
  cropNumbersOf,
  cropReducer,
  cropSentenceOf,
  initialCropState,
  phaseOf,
  resultSizeOf,
} from './crop-model.ts'
import type { CropState } from './crop-model.ts'
import { CropControls } from './CropControls.tsx'
import { CropFigure } from './CropFigure.tsx'
import { CropHeader } from './CropHeader.tsx'
import { CropStage } from './CropStage.tsx'
import { StateKey } from './StateKey.tsx'

/** How long a pretend load of the picture takes. */
const LOAD_MS = 900

/** The line that says which keys the stage takes. */
const KEYS_HELP =
  'Keys: the arrow keys move the crop box 10 units, and Shift with an arrow 50. On a handle the arrows resize from that edge; Page Up and Page Down move an edge 50, Home and End send it to its limit. Escape calls a drag off. Two fingers pinch to zoom.'

/**
 * Writes the crop's numbers in a short line for the eye.
 *
 * @param state - The cropper's state.
 * @returns The line, such as `x 150 · y 100 · 900 × 600 px · 3:2`, with ` · turned 90°` at its end for a turned picture.
 *
 * @example
 * ```ts
 * numbersLineOf(initialCropState()) // => 'x 150 · y 100 · 900 × 600 px · 3:2'
 * ```
 */
function numbersLineOf(state: CropState): string {
  const numbers = cropNumbersOf(state)
  const turned =
    state.view.turns === 0 ? '' : ` · turned ${String(state.view.turns * 90)}°`
  return `x ${String(numbers.x)} · y ${String(numbers.y)} · ${String(numbers.width)} × ${String(numbers.height)} px · ${numbers.ratio}${turned}`
}

/**
 * Image crop, Crop box and handles: a picture drawn in code, a crop box over it, and the controls of a cropper in a fake
 * application. The box moves by mouse, by finger or pen (anywhere on it), and by keyboard (the arrows, 10 units each
 * and 50 with Shift); eight handles resize it by pointer and by the arrows; a ratio (Free, 1:1, 4:3, 16:9, 3:4) refits
 * it; the zoom slider or a pinch zooms; two buttons turn the picture by 90° and a slider straightens it by up to 45°
 * either way. A live region says every change as the crop in pixels of the source and as a ratio, a preview shows what is
 * kept, Apply shows the result, and Reset starts again. A key under the stage names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `image-cropper--crop-box`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its cropper.
 *
 * @example
 * ```tsx
 * <CropBox />
 * ```
 */
export default function CropBox(): ReactElement {
  const [state, dispatch] = useReducer(cropReducer, undefined, initialCropState)
  const rootRef = useRef<HTMLDivElement>(null)
  const previousImage = useRef(state.image)
  const readoutId = useId()
  const helpId = useId()
  const frame = frameOf(state.view.turns)

  // A pretend load ends after a moment, and the timer is dropped if the page leaves the loading state first
  useEffect(() => {
    // Only a load that is on its way has an end to wait for
    if (state.image !== 'loading') {
      return undefined
    }
    const timer = setTimeout(() => {
      dispatch({ type: 'loaded' })
    }, LOAD_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [state.image])

  // When a load ends and the focus was lost with the cover that held it, the focus goes to where work starts
  useEffect(() => {
    const was = previousImage.current
    previousImage.current = state.image
    // Only the end of a load moves the focus
    if (was !== 'loading' || state.image === 'loading') {
      return
    }
    const lost =
      document.activeElement === null ||
      document.activeElement === document.body
    // A control that still has the focus keeps it
    if (lost) {
      rootRef.current
        ?.querySelector<HTMLElement>('[data-specimen-start]')
        ?.focus()
    }
  }, [state.image])

  const size = resultSizeOf(state)
  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6" ref={rootRef}>
        <CropHeader
          message={state.message}
          numbers={numbersLineOf(state)}
          phaseName={PHASE_NAMES[phaseOf(state)]}
          readoutId={readoutId}
          sentence={cropSentenceOf(state)}
        />
        <div className={LAYOUT_CLASS}>
          <div className="flex min-w-0 flex-col gap-3">
            <CropStage
              dispatch={dispatch}
              helpId={helpId}
              readoutId={readoutId}
              state={state}
            />
            <p className={KEYS_HELP_CLASS} id={helpId}>
              {KEYS_HELP}
            </p>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <CropFigure
              box={state.box}
              caption={`${String(size.width)} by ${String(size.height)} px at the picture's own size`}
              figureId="preview"
              frame={frame}
              title="Preview"
              view={state.view}
            />
            <CropControls dispatch={dispatch} state={state} />
            {state.applied === null ? null : (
              <CropFigure
                box={state.applied.box}
                caption={`Applied: ${String(resultSizeOf(state.applied).width)} by ${String(resultSizeOf(state.applied).height)} px`}
                figureId="result"
                frame={frameOf(state.applied.view.turns)}
                title="Result"
                view={state.applied.view}
              />
            )}
          </div>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
