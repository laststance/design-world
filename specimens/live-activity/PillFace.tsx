import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import {
  PILL_BUTTON_CLASS,
  PILL_BUTTON_INSIDE_CLASS,
  PILL_BUTTON_TONE,
  PILL_LABEL_CLASS,
  PILL_MESSAGE_CLASS,
  PILL_SHELL_CLASS,
} from './working-pill-class-names.ts'
import { PILL_WORDS } from './working-pill-model.ts'
import type { PillPhase } from './working-pill-model.ts'

/** What {@link PillFace} draws. */
interface PillFaceProps {
  /** The phase the pill is in; it picks the words. */
  readonly phase: PillPhase
  /** Whether the orb glows, the dots count up and a band of light crosses the label (where the reader allows motion). */
  readonly isMoving: boolean
  /** The control at the pill's end: the live button, or a picture of one on a sample. */
  readonly control: ReactElement
}

/**
 * The pill without its behaviour: the orb, the two-line label with its dots and the control at its end. The live pill
 * hands it a button and the state key hands it pictures of one, so that both draw the same pill.
 *
 * The working pill specimen and its state key call it.
 *
 * @param props - The phase, whether it moves and the control.
 * @returns The pill.
 *
 * @example
 * ```tsx
 * <PillFace control={<span>Stop</span>} isMoving phase="working" />
 * ```
 */
export function PillFace({
  phase,
  isMoving,
  control,
}: PillFaceProps): ReactElement {
  const words = PILL_WORDS[phase]
  return (
    // The pill lays itself out by the width of this box, the live pill's and a sample's alike
    <div className="@container">
      <div className={PILL_SHELL_CLASS}>
        <div className={PILL_MESSAGE_CLASS}>
          <span
            aria-hidden="true"
            className="wp-orb"
            data-moving={isMoving}
            data-phase={phase}
          />
          <p className={PILL_LABEL_CLASS}>
            <span className="status-shimmer" data-moving={isMoving}>
              {words.label}
              {/* The dots stand only where the work is still going on */}
              {words.isMoving ? (
                <span
                  aria-hidden="true"
                  className="wp-dots"
                  data-moving={isMoving}
                >
                  <i>.</i>
                  <i>.</i>
                  <i>.</i>
                </span>
              ) : null}
            </span>
          </p>
        </div>
        {control}
      </div>
    </div>
  )
}

/** What {@link PillButton} draws. */
interface PillButtonProps {
  /** The phase the pill is in; it picks the words and the colour. */
  readonly phase: PillPhase
  /** What a press does. */
  readonly onPress: () => void
}

/**
 * The button at the pill's end: Stop while the work runs, a dimmed "Stopping" while the stop is on its way, and Resume
 * once it has stopped. It is one button in one place in every phase, and the dimmed one still takes the keyboard.
 *
 * The working pill specimen puts it in {@link PillFace}.
 *
 * @param props - The phase and the press.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <PillButton onPress={() => dispatch({ type: 'press' })} phase="working" />
 * ```
 */
export function PillButton({ phase, onPress }: PillButtonProps): ReactElement {
  return (
    <Button
      className={`${PILL_BUTTON_CLASS} ${PILL_BUTTON_TONE[phase]}`}
      data-specimen-start=""
      disabled={phase === 'stopping'}
      focusableWhenDisabled
      onClick={onPress}
    >
      <span className={PILL_BUTTON_INSIDE_CLASS}>
        {PILL_WORDS[phase].button}
      </span>
    </Button>
  )
}
