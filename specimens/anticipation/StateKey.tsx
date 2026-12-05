import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import {
  PINNED_CONTROL_CLASS,
  SAMPLE_CONTROL_BASE_CLASS,
  SAMPLE_TAG_CLASS,
} from '../shared/transport-class-names.ts'

import {
  SAMPLE_DOT_CLASS,
  SAMPLE_FINISH_CLASS,
  SAMPLE_GHOST_CLASS,
  SAMPLE_ICON_CLASS,
  SAMPLE_PLACE_CLASS,
  SAMPLE_STACK_CLASS,
  SAMPLE_TRACK_CLASS,
} from './class-names.ts'

/** What {@link TrackSample} draws. */
interface TrackSampleProps {
  /** Where the icon stands on the track. */
  readonly place: keyof typeof SAMPLE_PLACE_CLASS
  /** Whether the dashed outline of the place the icon started from is drawn. */
  readonly hasGhost: boolean
  /** The name tag under the track, for a state the track alone does not tell from another; none by default. */
  readonly tag?: string
}

/**
 * A small track pinned in one state, for the state key: the icon where it stands in that state, and when it has left the
 * start, a dashed outline where it began. It is a picture, so it takes no focus; the key hides its samples from assistive
 * technology.
 *
 * @param props - Where the icon stands, whether its start is outlined, and an optional tag.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <TrackSample hasGhost place="end" />
 * ```
 */
function TrackSample({ place, hasGhost, tag }: TrackSampleProps): ReactElement {
  return (
    <span className={SAMPLE_STACK_CLASS}>
      <span className={SAMPLE_TRACK_CLASS}>
        {hasGhost ? <span className={SAMPLE_GHOST_CLASS} /> : null}
        <span className={`${SAMPLE_ICON_CLASS} ${SAMPLE_PLACE_CLASS[place]}`} />
        <span className={SAMPLE_FINISH_CLASS} />
      </span>
      {/* A tag is drawn only for the states that need a word beside their track */}
      {tag === undefined ? null : (
        <span className={SAMPLE_TAG_CLASS}>{tag}</span>
      )}
    </span>
  )
}

/** What {@link ButtonSample} draws. */
interface ButtonSampleProps {
  /** The look the button is held in. */
  readonly look: 'hover' | 'press' | 'focus'
}

/**
 * The Go button pinned in one look, for the state key: the same dot and words as the real button, with the state held on by
 * plain classes instead of by the pointer or the keyboard. It is a picture, so it takes no focus.
 *
 * @param props - The look.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <ButtonSample look="hover" />
 * ```
 */
function ButtonSample({ look }: ButtonSampleProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_CONTROL_BASE_CLASS} ${PINNED_CONTROL_CLASS[look]}`}
      data-face={look}
    >
      <span className={SAMPLE_DOT_CLASS} />
      Go
    </span>
  )
}

/**
 * The states of the anticipation specimen, named. The live moves above show each of them as it happens; here each is held
 * still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'at-rest',
    name: 'At rest',
    description:
      'Both icons stand at the start of their tracks. At rest is the button that is pressed.',
    sample: <TrackSample hasGhost={false} place="start" />,
  },
  {
    id: 'playing',
    name: 'Playing',
    description:
      'Go was pressed. The icon with a wind-up leans back 14 px first, then both travel for 900 ms. Press Go again and the move starts over from the start.',
    sample: <TrackSample hasGhost place="middle" />,
  },
  {
    id: 'at-the-end',
    name: 'At the end',
    description:
      'The move is over. Both icons rest at the line, and Go is the button that is pressed.',
    sample: <TrackSample hasGhost place="end" />,
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'Your system asks for less motion: Go puts both icons at the end at once, with no wind-up and no travel.',
    sample: <TrackSample hasGhost place="end" tag="No travel" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: its border and its surface get lighter. A touch screen has no hover.',
    sample: <ButtonSample look="hover" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: it turns darker and its border brighter.',
    sample: <ButtonSample look="press" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button: a white outline stands off its edge.',
    sample: <ButtonSample look="focus" />,
  },
]

/**
 * The key of the specimen's states: a list with a pinned sample of each state beside its name and a sentence. The live
 * moves above it are the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a press re-renders the page on its own and leaves the key
 * alone. The specimen draws it under the three poses.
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
      intro="Every state of the two icons, held still and named. Press At rest and Go above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
