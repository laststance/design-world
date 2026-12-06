import { Button } from '@base-ui/react/button'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import type { ActionDispatch, ReactElement } from 'react'

import { canHover, isKeyboardFocus } from '../shared/pointer-kind.ts'
import {
  CONTROL_BASE_CLASS,
  CONTROL_CLASS,
  CONTROL_ICON_FIRST_CLASS,
  CONTROLS_CLASS,
} from '../shared/transport-class-names.ts'
import { TransportIcon } from '../shared/transport-icons.tsx'

import { PICKER_CLASS, PICKER_LABEL_CLASS, RADIO_CLASS } from './class-names.ts'
import { PHRASES } from './scramble-model.ts'
import type { ScrambleAction, ScrambleState } from './scramble-model.ts'

/** What {@link ScrambleControls} draws. */
interface ScrambleControlsProps {
  /** The id of the chosen phrase. */
  readonly phraseId: ScrambleState['phraseId']
  /** How many runs have begun: the control says Decode before the first and Replay after it. */
  readonly runs: ScrambleState['runs']
  /** Whether the system asks for less motion, which leaves nothing for the control to run. */
  readonly isReducedMotion: ScrambleState['isReducedMotion']
  /** Sends what a hover, a focus, a press or a choice did to the reducer. */
  readonly dispatch: ActionDispatch<[action: ScrambleAction]>
}

/**
 * The controls of the text scramble: the Decode control, which starts the churn when the pointer rests on it or the
 * keyboard arrives on it and starts it over when it is pressed (it reads Replay after the first run), and a picker of
 * three phrases. Each is a real control 44 px tall with its name in words. Under reduced motion the Decode control is
 * disabled but keeps the focus, since nothing churns.
 *
 * The specimen draws it under the line.
 *
 * @param props - The chosen phrase, the runs so far, the motion setting and the reducer's dispatch.
 * @returns The row of controls.
 *
 * @example
 * ```tsx
 * <ScrambleControls dispatch={dispatch} isReducedMotion={false} phraseId="access" runs={0} />
 * ```
 */
export function ScrambleControls({
  phraseId,
  runs,
  isReducedMotion,
  dispatch,
}: ScrambleControlsProps): ReactElement {
  const hasRun = runs > 0
  return (
    <div className="flex flex-col gap-4">
      <div className={CONTROLS_CLASS}>
        <Button
          // The icon comes before the words, so its side gives up 2px
          className={`${CONTROL_BASE_CLASS} ${CONTROL_CLASS} ${CONTROL_ICON_FIRST_CLASS}`}
          disabled={isReducedMotion}
          focusableWhenDisabled
          onClick={() => {
            dispatch({ type: 'replay' })
          }}
          onFocus={(event) => {
            // Only the keyboard's arrival is a preview: a press focuses the button too, and starts its own run
            if (isKeyboardFocus(event.currentTarget)) {
              dispatch({ type: 'start' })
            }
          }}
          onPointerEnter={(event) => {
            // A finger's tap would start a run that its own press starts again
            if (canHover(event.pointerType)) {
              dispatch({ type: 'start' })
            }
          }}
        >
          <TransportIcon name={hasRun ? 'replay' : 'decode'} />
          {hasRun ? 'Replay' : 'Decode'}
        </Button>
      </div>
      <div className="flex flex-col gap-2">
        <p className={PICKER_LABEL_CLASS} id="phrase-picker-label">
          Phrase
        </p>
        <RadioGroup
          aria-labelledby="phrase-picker-label"
          className={PICKER_CLASS}
          onValueChange={(value) => {
            dispatch({ type: 'choose', phraseId: value })
          }}
          value={phraseId}
        >
          {PHRASES.map((phrase) => (
            <Radio.Root
              className={RADIO_CLASS}
              key={phrase.id}
              nativeButton
              render={<button type="button" />}
              value={phrase.id}
            >
              {phrase.label}
            </Radio.Root>
          ))}
        </RadioGroup>
      </div>
    </div>
  )
}
