import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import type { Phase } from './anticipation-model.ts'
import {
  CHOICE_BUTTON_CLASS,
  CHOICE_DOT_CLASS,
  CHOICE_GROUP_CLASS,
  CHOICE_LEGEND_CLASS,
  CHOICE_ROW_CLASS,
} from './class-names.ts'

/** What {@link WindUpControls} draws. */
interface WindUpControlsProps {
  /** Where the icons are: it tells which of the two buttons is the one they are in. */
  readonly phase: Phase
  /** Called when Go is pressed, every time, whether or not a run is going. */
  readonly onGo: () => void
  /** Called when At rest is pressed. */
  readonly onRest: () => void
}

/**
 * The two buttons of the specimen, in a group named Icon: At rest puts both icons back at the start, and Go plays the move
 * from the start. Both are real buttons 44 px tall. The one the icons are in is `aria-pressed` and shows it by a filled
 * dot and a blue edge, never by colour alone. Go is no radio: it can be pressed again while it is the one the icons are
 * in, and each press plays the move once more.
 *
 * The specimen draws it above the status panel.
 *
 * @param props - The phase the icons are in and what each button does.
 * @returns The group of buttons.
 *
 * @example
 * ```tsx
 * <WindUpControls onGo={go} onRest={rest} phase="rest" />
 * ```
 */
export function WindUpControls({
  phase,
  onGo,
  onRest,
}: WindUpControlsProps): ReactElement {
  return (
    <fieldset className={CHOICE_GROUP_CLASS}>
      <legend className={CHOICE_LEGEND_CLASS}>Icon</legend>
      <div className={CHOICE_ROW_CLASS}>
        <Button
          aria-pressed={phase === 'rest'}
          className={CHOICE_BUTTON_CLASS}
          onClick={onRest}
        >
          <span aria-hidden="true" className={CHOICE_DOT_CLASS} />
          At rest
        </Button>
        <Button
          aria-pressed={phase !== 'rest'}
          className={CHOICE_BUTTON_CLASS}
          data-specimen-start=""
          onClick={onGo}
        >
          <span aria-hidden="true" className={CHOICE_DOT_CLASS} />
          Go
        </Button>
      </div>
    </fieldset>
  )
}
