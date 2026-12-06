import { Button } from '@base-ui/react/button'
import type { ReactElement, ReactNode } from 'react'

import {
  CONTROL_BUTTON_CLASS,
  CONTROL_INSIDE_CLASS,
} from './status-class-names.ts'

/** What {@link StatusButton} draws. */
interface StatusButtonProps {
  /** The words of the control. They are its accessible name, so a voice command can say them. */
  readonly children: ReactNode
  /** What a press does. */
  readonly onPress: () => void
  /** Whether the control is dimmed and takes no press; it stays on the Tab path, so the focus never falls to the page. */
  readonly isDimmed?: boolean
  /** Whether the control is where the stage puts the reader's focus when it lets them in. */
  readonly isStart?: boolean
}

/**
 * The specimen's own control of the waiting and status specimens (Pause, Stop, Start again): a native button of Base
 * UI that is 40 px high with a mouse and 44 px on a touch screen, shades under a press and gives a little inside.
 *
 * The pinned terminal bar, the setup wait, the glyph status line, the task steps, the working pill and the take-over
 * cues each draw their controls with it, so that no two of them answer a press differently.
 *
 * @param props - The words, the press, whether it is dimmed and whether it is the start control.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <StatusButton onPress={() => dispatch({ type: 'toggle' })}>Pause</StatusButton>
 * ```
 */
export function StatusButton({
  children,
  onPress,
  isDimmed = false,
  isStart = false,
}: StatusButtonProps): ReactElement {
  return (
    <Button
      className={CONTROL_BUTTON_CLASS}
      data-specimen-start={isStart ? '' : undefined}
      disabled={isDimmed}
      focusableWhenDisabled
      onClick={onPress}
    >
      <span className={CONTROL_INSIDE_CLASS}>{children}</span>
    </Button>
  )
}
