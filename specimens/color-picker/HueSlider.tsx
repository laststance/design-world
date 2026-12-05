import { useRef } from 'react'
import type { Dispatch, KeyboardEvent, ReactElement } from 'react'

import { HUE_GRADIENT, HUE_TRACK_CLASS, THUMB_CLASS } from './class-names.ts'
import { HUE_MAX, hueValueText } from './color-model.ts'
import type { Hsv } from './color-model.ts'
import { hexOf, hueNudgeForKey } from './picker-model.ts'
import type { PickerAction } from './picker-model.ts'
import { useThumbDrag } from './use-thumb-drag.ts'

/** What {@link HueSlider} draws. */
interface HueSliderProps {
  /** The colour: its hue places the thumb and the rest of it paints the thumb. */
  readonly hsv: Hsv
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<PickerAction>
}

/**
 * The hue strip: the colours of the wheel laid in a line, with one thumb for the hue. It is a slider of the ARIA
 * pattern: a pointer drags the thumb along the strip, the arrows move it by one degree (ten with Shift), Page Up and
 * Page Down by ten, and Home and End go to the ends. Its `aria-valuetext` gives the degrees and the name of the hue.
 *
 * The picker specimen draws it once, under the field.
 *
 * @param props - The colour and the dispatch.
 * @returns The strip.
 *
 * @example
 * ```tsx
 * <HueSlider dispatch={dispatch} hsv={state.hsv} />
 * ```
 */
export function HueSlider({ hsv, dispatch }: HueSliderProps): ReactElement {
  const thumbRef = useRef<HTMLDivElement>(null)
  const { isDragging, trackHandlers } = useThumbDrag((across) => {
    dispatch({ type: 'set-hue', hue: across * HUE_MAX })
  }, thumbRef)

  const pressKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    const nudge = hueNudgeForKey(event.key, event.shiftKey)
    // A key that is not the slider's keeps its own meaning, a Tab above all
    if (nudge === null) {
      return
    }
    event.preventDefault()
    // The step starts from the degrees the thumb says, so that a key moves from what a reader heard
    dispatch({ type: 'set-hue', hue: Math.round(hsv.hue) + nudge })
  }

  return (
    <div
      {...trackHandlers}
      className={HUE_TRACK_CLASS}
      style={{ backgroundImage: HUE_GRADIENT }}
    >
      <div
        aria-label="Hue"
        aria-valuemax={HUE_MAX}
        aria-valuemin={0}
        aria-valuenow={Math.round(hsv.hue)}
        aria-valuetext={hueValueText(hsv.hue)}
        className={`${THUMB_CLASS} top-1/2`}
        data-dragging={isDragging ? '' : undefined}
        onKeyDown={pressKey}
        ref={thumbRef}
        role="slider"
        style={{
          backgroundColor: hexOf({ ...hsv, saturation: 100, value: 100 }),
          left: `${(hsv.hue / HUE_MAX) * 100}%`,
        }}
        tabIndex={0}
      />
    </div>
  )
}
