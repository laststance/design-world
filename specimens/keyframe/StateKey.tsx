import { memo } from 'react'
import type { ReactElement } from 'react'

import { ControlFace } from '../shared/ControlFace.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  MINI_CAPTION_CLASS,
  MINI_DIAMOND_CLASS,
  MINI_DIAMOND_FILLED_CLASS,
  MINI_DIAMOND_HOLLOW_CLASS,
  MINI_PLAYHEAD_CLASS,
  MINI_TRACK_CLASS,
} from './class-names.ts'

/** One diamond of a picture: where it stands on the track, as a percentage, and how it is held. */
interface MiniDiamond {
  /** The diamond's place on the track, from 0 to 100. */
  readonly at: number
  /** Whether the diamond is the selected one: filled. */
  readonly isSelected?: boolean
  /** Where the diamond stood before it was dragged, as a percentage; drawn as a dashed outline. */
  readonly wasAt?: number
}

/** What {@link MiniTimeline} draws. */
interface MiniTimelineProps {
  /** The id the picture carries as `data-sample`. */
  readonly id: string
  /** The keyframes, as diamonds. */
  readonly diamonds: readonly MiniDiamond[]
  /** The playhead's place on the track, as a percentage. */
  readonly playhead: number
  /** The words under the picture. */
  readonly caption: string
}

/**
 * A small timeline held in one state, for the state key: a track with its diamonds and its playhead line. It is a picture, so
 * it holds nothing that takes focus; the words under it say what it shows.
 *
 * @param props - The picture's id, its diamonds, its playhead and its caption.
 * @returns The picture.
 */
function MiniTimeline({
  id,
  diamonds,
  playhead,
  caption,
}: MiniTimelineProps): ReactElement {
  return (
    <span className="block" data-sample={id}>
      <span className={MINI_TRACK_CLASS}>
        {diamonds.map((diamond) => (
          <span key={diamond.at}>
            {/* A diamond that was dragged leaves a dashed outline where it stood */}
            {diamond.wasAt === undefined ? null : (
              <span
                className={`${MINI_DIAMOND_CLASS} ${MINI_DIAMOND_HOLLOW_CLASS} border-dashed opacity-60`}
                style={{ left: `${String(diamond.wasAt)}%` }}
              />
            )}
            <span
              className={`${MINI_DIAMOND_CLASS} ${diamond.isSelected === true ? MINI_DIAMOND_FILLED_CLASS : MINI_DIAMOND_HOLLOW_CLASS}`}
              style={{ left: `${String(diamond.at)}%` }}
            />
          </span>
        ))}
        <span
          className={MINI_PLAYHEAD_CLASS}
          style={{ left: `${String(playhead)}%` }}
        />
      </span>
      <span className={MINI_CAPTION_CLASS}>{caption}</span>
    </span>
  )
}

/** The three keyframes of the pictures: at 0, 40 and 100 percent of the track. */
const THREE: readonly MiniDiamond[] = [{ at: 4 }, { at: 40 }, { at: 96 }]

/**
 * The states of the keyframe specimen, named. The timeline above shows each of them as it happens; here each is held still
 * beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'paused',
    name: 'Paused',
    description:
      'Nothing runs and nothing is held. The playhead stands where it was left, and the box is drawn from the keyframes at that time.',
    sample: (
      <MiniTimeline
        caption="playhead at 0 ms"
        diamonds={THREE}
        id="paused"
        playhead={4}
      />
    ),
  },
  {
    id: 'scrubbing',
    name: 'Scrubbing',
    description:
      'The playhead is held and dragged along the scrubber bar. The box passes through the in-between frames as it goes, one for each position.',
    sample: (
      <MiniTimeline
        caption="playhead held at 62%"
        diamonds={THREE}
        id="scrubbing"
        playhead={62}
      />
    ),
  },
  {
    id: 'playing',
    name: 'Playing',
    description:
      'The playhead runs from where it is to 1000 ms by itself, and stops at the end. Pause stops it where it is.',
    sample: (
      <MiniTimeline
        caption="runs by itself"
        diamonds={THREE}
        id="playing"
        playhead={30}
      />
    ),
  },
  {
    id: 'keyframe-selected',
    name: 'Keyframe selected',
    description:
      'A diamond has the focus or was pressed: it is filled, and the two sliders now set its position and its opacity.',
    sample: (
      <MiniTimeline
        caption="keyframe 2 selected"
        diamonds={[{ at: 4 }, { at: 40, isSelected: true }, { at: 96 }]}
        id="keyframe-selected"
        playhead={4}
      />
    ),
  },
  {
    id: 'keyframe-dragging',
    name: 'Keyframe dragging',
    description:
      'A diamond is held and moved along its row, never past its neighbours. The dashed outline is where it stood; the motion on both sides of it changes speed.',
    sample: (
      <MiniTimeline
        caption="keyframe 2 dragged to 55%"
        diamonds={[
          { at: 4 },
          { at: 55, isSelected: true, wasAt: 40 },
          { at: 96 },
        ]}
        id="keyframe-dragging"
        playhead={4}
      />
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'The reader asked their system for less motion. Play is off (dashed and dim), and nothing runs by itself. The playhead still scrubs, so every frame can be looked at one by one.',
    sample: <ControlFace icon="play" label="Play" look="disabled" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button or a diamond: its surface gets lighter. A touch screen has no hover.',
    sample: <ControlFace icon="play" label="Play" look="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button, the scrubber, a diamond or a slider: a white outline stands off its edge.',
    sample: <ControlFace icon="play" label="Play" look="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: it turns darker and its border brighter.',
    sample: <ControlFace icon="play" label="Play" look="press" />,
  },
]

/** What {@link StateKey} draws. */
interface StateKeyProps {
  /** The sentence above the list, which says how to see each state: it names Play only when Play is on. */
  readonly intro: string
}

/**
 * The key of the keyframe specimen's states: a list with a held picture of each state beside its name and a sentence. The
 * timeline above it is the real thing; this is the page naming what each look is.
 *
 * Only its introduction changes (with the reader's motion setting), so it is memoised: a move of the playhead re-renders the
 * page on its own and leaves the key alone. The specimen draws it under the code.
 *
 * @param props - The sentence above the list.
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey intro="Every state of the animation, held still and named." />
 * ```
 */
export const StateKey = memo(function StateKey({
  intro,
}: StateKeyProps): ReactElement {
  return <StateKeyList intro={intro} states={NAMED_STATES} />
})
