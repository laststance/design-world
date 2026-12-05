import type { Dispatch, ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import { SWATCH_CLASS, SWATCH_GRID_CLASS } from './class-names.ts'
import { inkOn, SWATCHES } from './picker-model.ts'
import type { PickerAction } from './picker-model.ts'

/** What {@link Swatches} draws. */
interface SwatchesProps {
  /** The colour as hex text: the swatch that holds the same hex is the one that is on. */
  readonly hex: string
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<PickerAction>
}

/**
 * The row of swatches: a few colours to choose from, as buttons named after the colour and its hex (`Amber, #e69f00`).
 * The swatch that holds the colour that is on says `aria-pressed` and shows a check mark in the ink that reads on it, so
 * that the choice is never only an outline.
 *
 * The picker specimen draws it under the hex box.
 *
 * @param props - The hex of the colour that is on and the dispatch.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <Swatches dispatch={dispatch} hex="#e69f00" />
 * ```
 */
export function Swatches({ hex, dispatch }: SwatchesProps): ReactElement {
  return (
    <div aria-label="Swatches" className={SWATCH_GRID_CLASS} role="group">
      {SWATCHES.map((swatch) => (
        <button
          aria-label={`${swatch.name}, ${swatch.hex}`}
          aria-pressed={swatch.hex === hex}
          className={SWATCH_CLASS}
          key={swatch.id}
          onClick={() => {
            dispatch({ type: 'pick-swatch', id: swatch.id })
          }}
          style={{ backgroundColor: swatch.hex, color: inkOn(swatch.hex) }}
          type="button"
        >
          {swatch.hex === hex ? <CheckIcon className="size-5" /> : null}
        </button>
      ))}
    </div>
  )
}
