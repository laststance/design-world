import { useRef } from 'react'
import type { Dispatch, KeyboardEvent, ReactElement } from 'react'

import {
  FIELD_CLASS,
  FIELD_SHADE_GRADIENT,
  THUMB_CLASS,
} from './class-names.ts'
import {
  fieldValueText,
  hsvToRgb,
  PERCENT_MAX,
  rgbToHex,
} from './color-model.ts'
import type { Hsv } from './color-model.ts'
import { fieldNudgeForKey, hexOf } from './picker-model.ts'
import type { PickerAction } from './picker-model.ts'
import { useThumbDrag } from './use-thumb-drag.ts'

/** What {@link ColorField} draws. */
interface ColorFieldProps {
  /** The colour: its hue paints the field and its saturation and brightness place the thumb. */
  readonly hsv: Hsv
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<PickerAction>
}

/**
 * The saturation and brightness field: a square painted with the colour's hue, white at its left edge and black at its
 * bottom, in which one thumb sets two numbers at once. A pointer drags the thumb anywhere in the square. The keyboard
 * moves it from the thumb, which is one slider with two axes: Left and Right change the saturation, Up and Down the
 * brightness, Shift makes an arrow ten times as large, Page Up and Page Down move the brightness by ten, and Home and
 * End go to the least and the most saturation. Its `aria-valuetext` says both numbers in words.
 *
 * The picker specimen draws it once, above the hue strip.
 *
 * @param props - The colour and the dispatch.
 * @returns The field.
 *
 * @example
 * ```tsx
 * <ColorField dispatch={dispatch} hsv={state.hsv} />
 * ```
 */
export function ColorField({ hsv, dispatch }: ColorFieldProps): ReactElement {
  const thumbRef = useRef<HTMLDivElement>(null)
  const { isDragging, trackHandlers } = useThumbDrag((across, down) => {
    dispatch({
      type: 'set-field',
      saturation: across * PERCENT_MAX,
      value: (1 - down) * PERCENT_MAX,
    })
  }, thumbRef)

  const pressKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    const nudge = fieldNudgeForKey(event.key, event.shiftKey)
    // A key that is not the field's keeps its own meaning, a Tab above all
    if (nudge === null) {
      return
    }
    event.preventDefault()
    // The step starts from the number the thumb says, so that a key moves from what a reader heard
    dispatch({
      type: 'set-field',
      saturation: Math.round(hsv.saturation) + nudge.saturation,
      value: Math.round(hsv.value) + nudge.value,
    })
  }

  const pureHue = rgbToHex(hsvToRgb({ ...hsv, saturation: 100, value: 100 }))
  return (
    <div
      {...trackHandlers}
      className={FIELD_CLASS}
      style={{
        backgroundColor: pureHue,
        backgroundImage: FIELD_SHADE_GRADIENT,
      }}
    >
      <div
        aria-label="Saturation and brightness"
        aria-roledescription="2D slider"
        aria-valuemax={PERCENT_MAX}
        aria-valuemin={0}
        aria-valuenow={Math.round(hsv.saturation)}
        aria-valuetext={fieldValueText(hsv)}
        className={THUMB_CLASS}
        data-dragging={isDragging ? '' : undefined}
        data-specimen-start=""
        onKeyDown={pressKey}
        ref={thumbRef}
        role="slider"
        style={{
          backgroundColor: hexOf(hsv),
          left: `${hsv.saturation}%`,
          top: `${PERCENT_MAX - hsv.value}%`,
        }}
        tabIndex={0}
      />
    </div>
  )
}
