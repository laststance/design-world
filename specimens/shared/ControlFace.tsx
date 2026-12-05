import type { ReactElement } from 'react'

import {
  PINNED_CONTROL_CLASS,
  SAMPLE_CONTROL_BASE_CLASS,
} from './transport-class-names.ts'
import { TransportIcon } from './transport-icons.tsx'
import type { TransportIconName } from './transport-icons.tsx'

/** The look a control face is held in: a key of {@link PINNED_CONTROL_CLASS}. */
type FaceLook = keyof typeof PINNED_CONTROL_CLASS

/** What {@link ControlFace} draws, and what a sample of a state key gives it. */
export interface ControlFaceProps {
  /** The icon, which stands before the label. */
  readonly icon: TransportIconName
  /** The words on the face; none leaves the icon alone, for a sample too narrow for the words. */
  readonly label?: string
  /** The look the face is held in. */
  readonly look: FaceLook
}

/**
 * A control pinned in one look, for the state key: the same icon and surface as a real control, with the state held on
 * by plain classes instead of by the pointer or the keyboard. It is a picture, so it takes no focus; the state key
 * hides its samples from assistive technology.
 *
 * The state keys of the Rotating words, Text scramble and Typewriter specimens draw it.
 *
 * @param props - The icon, the label and the look.
 * @returns The face.
 *
 * @example
 * ```tsx
 * <ControlFace icon="pause" label="Pause" look="hover" />
 * ```
 */
export function ControlFace({
  icon,
  label,
  look,
}: ControlFaceProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_CONTROL_BASE_CLASS} ${PINNED_CONTROL_CLASS[look]}`}
      data-face={look}
    >
      <TransportIcon name={icon} />
      {label}
    </span>
  )
}
