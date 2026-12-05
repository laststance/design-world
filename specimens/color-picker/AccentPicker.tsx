import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import { PART_HEADING_CLASS, PREVIEW_CLASS } from './class-names.ts'
import { ColorField } from './ColorField.tsx'
import { ContrastNote } from './ContrastNote.tsx'
import { HexField } from './HexField.tsx'
import { HueSlider } from './HueSlider.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import {
  hexOf,
  initialPickerState,
  inkOn,
  pickerReducer,
} from './picker-model.ts'
import { Swatches } from './Swatches.tsx'

/**
 * Colour picker, Accent colour: a made-up notes app lets its owner choose the accent colour of a notebook. A field sets
 * saturation and brightness together and a strip sets the hue, by pointer, by finger or by the keyboard; a hex box
 * takes a typed value and shows an invalid state; eight swatches offer ready colours; Copy writes the hex to the
 * clipboard; and a note says how white and black text read on the colour. Nothing is saved or sent, and no eyedropper
 * is needed.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `color-picker--accent-colour`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the picker, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <AccentPicker />
 * ```
 */
export default function AccentPicker(): ReactElement {
  const [state, dispatch] = useReducer(
    pickerReducer,
    undefined,
    initialPickerState,
  )
  const hex = hexOf(state.hsv)

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Choose the accent colour of a notebook. Drag in the square and along the strip, or Tab to a thumb and use the arrows; type a hex value, press a swatch or copy the result. Nothing is saved."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Notebook accent colour"
      >
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h2 className={PART_HEADING_CLASS}>
              Saturation, brightness and hue
            </h2>
            <ColorField dispatch={dispatch} hsv={state.hsv} />
            <HueSlider dispatch={dispatch} hsv={state.hsv} />
          </div>
          <div className="flex flex-col gap-4">
            <h2 className={PART_HEADING_CLASS}>Colour</h2>
            <div
              aria-label={`Chosen colour ${hex}`}
              className={PREVIEW_CLASS}
              role="img"
              style={{ backgroundColor: hex, color: inkOn(hex) }}
            >
              <span aria-hidden="true">Accent</span>
              <span aria-hidden="true">{hex}</span>
            </div>
            <HexField dispatch={dispatch} field={state.hexField} hex={hex} />
            <h2 className={PART_HEADING_CLASS}>Swatches</h2>
            <Swatches dispatch={dispatch} hex={hex} />
            <h2 className={PART_HEADING_CLASS}>Text on this colour</h2>
            <ContrastNote hex={hex} />
          </div>
        </div>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last action: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
