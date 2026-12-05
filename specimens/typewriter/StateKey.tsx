import { memo } from 'react'
import type { ReactElement } from 'react'

import { ControlFace } from '../shared/ControlFace.tsx'
import type { ControlFaceProps } from '../shared/ControlFace.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import {
  SAMPLE_CONTROLS_CLASS,
  SAMPLE_TAG_CLASS,
} from '../shared/transport-class-names.ts'

import { SAMPLE_BLOCK_CLASS, SAMPLE_LINE_CLASS } from './class-names.ts'
import { TypedLine } from './TypedLine.tsx'
import { lineOf } from './typewriter-model.ts'

/** The line every sample shows: the last one of the typewriter. */
const SAMPLE_LINE = lineOf(2)

/** What {@link SampleBlock} draws. */
interface SampleBlockProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The text typed so far on the sample. */
  readonly typed: string
  /** The name of the state, written on the sample. */
  readonly tag: string
  /** The controls under the line, each in the look the state gives it. */
  readonly faces: readonly ControlFaceProps[]
}

/**
 * A small copy of the line, held in one state: the typed text with its caret, the name of the state as a word, and the
 * controls in the look that state gives them. The caret is solid on every sample, since a still cannot blink: the
 * state's description says where it blinks.
 *
 * @param props - The sample's id, typed text, tag and faces.
 * @returns The sample.
 */
function SampleBlock({
  id,
  typed,
  tag,
  faces,
}: SampleBlockProps): ReactElement {
  return (
    <div className={SAMPLE_BLOCK_CLASS} data-sample={id}>
      <p className={SAMPLE_LINE_CLASS}>
        <TypedLine isBlinking={false} line={SAMPLE_LINE} typed={typed} />
      </p>
      <span className={SAMPLE_TAG_CLASS}>{tag}</span>
      <div className={SAMPLE_CONTROLS_CLASS}>
        {faces.map((face) => (
          <ControlFace key={`${face.icon}-${face.look}`} {...face} />
        ))}
      </div>
    </div>
  )
}

/** The three controls on a block that types, as icons: Pause, Replay and Skip to end. */
const TYPING_FACES: readonly ControlFaceProps[] = [
  { icon: 'pause', look: 'rest' },
  { icon: 'replay', look: 'rest' },
  { icon: 'skip-to-end', look: 'rest' },
]

/**
 * The states of the typewriter, named. The line above shows each of them as it is used; here each is held still beside
 * its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'typing',
    name: 'Typing',
    description:
      'One character appears every 70 milliseconds behind a solid caret, and the room for the whole line is already kept.',
    sample: (
      <SampleBlock
        faces={TYPING_FACES}
        id="typing"
        tag="Typing"
        typed="Ship it be"
      />
    ),
  },
  {
    id: 'caret-at-rest',
    name: 'Caret at rest',
    description:
      'A whole line waits 1.6 seconds, and an empty line 0.45 seconds, with the caret blinking on and off before the typing goes on.',
    sample: (
      <SampleBlock
        faces={TYPING_FACES}
        id="caret-at-rest"
        tag="Caret at rest"
        typed={SAMPLE_LINE}
      />
    ),
  },
  {
    id: 'deleting',
    name: 'Deleting',
    description:
      'The line is taken back one character every 35 milliseconds, with the caret solid, until the empty line is left.',
    sample: (
      <SampleBlock
        faces={TYPING_FACES}
        id="deleting"
        tag="Deleting"
        typed="Ship"
      />
    ),
  },
  {
    id: 'paused',
    name: 'Paused',
    description:
      'The reader pressed Pause: the text stays where it is, the caret is solid, and the button says Play.',
    sample: (
      <SampleBlock
        faces={[
          { icon: 'play', look: 'rest' },
          { icon: 'replay', look: 'rest' },
          { icon: 'skip-to-end', look: 'rest' },
        ]}
        id="paused"
        tag="Paused"
        typed="Ship it be"
      />
    ),
  },
  {
    id: 'finished',
    name: 'Finished',
    description:
      'The last line stays on show with its caret blinking. Pause and Skip to end are dashed and dim; Replay starts again.',
    sample: (
      <SampleBlock
        faces={[
          { icon: 'pause', look: 'disabled' },
          { icon: 'replay', look: 'rest' },
          { icon: 'skip-to-end', look: 'disabled' },
        ]}
        id="finished"
        tag="Finished"
        typed={SAMPLE_LINE}
      />
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'When the system asks for less motion the first line is shown whole with a steady caret, nothing is typed, and the three controls are dashed and dim.',
    sample: (
      <SampleBlock
        faces={[
          { icon: 'pause', look: 'disabled' },
          { icon: 'replay', look: 'disabled' },
          { icon: 'skip-to-end', look: 'disabled' },
        ]}
        id="reduced-motion"
        tag="Reduced motion"
        typed={SAMPLE_LINE}
      />
    ),
  },
  {
    id: 'button-hover',
    name: 'Button hover',
    description:
      'The pointer is over a control: its border and surface get lighter. A touch screen has no hover.',
    sample: (
      <div className={SAMPLE_CONTROLS_CLASS} data-sample="button-hover">
        <ControlFace icon="replay" label="Replay" look="hover" />
      </div>
    ),
  },
  {
    id: 'button-press',
    name: 'Button press',
    description:
      'A mouse button or a finger is down on a control: its surface turns darker and its border brighter.',
    sample: (
      <div className={SAMPLE_CONTROLS_CLASS} data-sample="button-press">
        <ControlFace icon="replay" label="Replay" look="press" />
      </div>
    ),
  },
  {
    id: 'button-focus',
    name: 'Button focus',
    description:
      'The keyboard is on a control: a white outline stands off its edge.',
    sample: (
      <div className={SAMPLE_CONTROLS_CLASS} data-sample="button-focus">
        <ControlFace icon="replay" label="Replay" look="focus" />
      </div>
    ),
  },
]

/**
 * The key of the typewriter's states: a list with a pinned sample of each state beside its name and a sentence. The
 * line above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: each typed character re-renders the line and leaves the
 * key alone. The specimen draws it under the controls.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the typewriter, held still and named. Use the line above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
