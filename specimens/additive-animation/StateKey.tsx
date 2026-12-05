import { memo } from 'react'
import type { ReactElement } from 'react'

import { ControlFace } from '../shared/ControlFace.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { jumpsOf, pathOf, positionAt } from './additive-model.ts'
import type { LaneMode, Point, Press } from './additive-model.ts'
import { SAMPLE_PLOT_CLASS } from './class-names.ts'
import { PathPlot } from './PathPlot.tsx'
import type { PlotLayer, Tone } from './PathPlot.tsx'

/** Where every sample series begins. */
const ORIGIN: Point = { x: 0, y: 0 }

/** The first press of the samples: Right at the start. */
const RIGHT_AT_START: Press = {
  id: 1,
  direction: 'right',
  atMs: 0,
  from: ORIGIN,
  to: { x: 50, y: 0 },
}

/** The second press of the samples: Down, 400 ms after the first, while it is still running. */
const DOWN_WHILE_RUNNING: Press = {
  id: 2,
  direction: 'down',
  atMs: 400,
  from: { x: 50, y: 0 },
  to: { x: 50, y: 50 },
}

/** The two presses of the samples. */
const TWO_PRESSES: readonly Press[] = [RIGHT_AT_START, DOWN_WHILE_RUNNING]

/**
 * Makes the path of a lane for a sample: its road, its jumps, and whether it is a cut.
 *
 * @param tone - The lane.
 * @param mode - The lane's mode.
 * @param presses - The presses of the sample.
 * @returns The layer to draw.
 */
function layerOf(
  tone: Tone,
  mode: LaneMode,
  presses: readonly Press[],
): PlotLayer {
  return {
    tone,
    points: pathOf(mode, ORIGIN, presses),
    jumps: jumpsOf(mode, ORIGIN, presses),
    isCut: mode === 'cut',
  }
}

/** What {@link Sample} draws. */
interface SampleProps {
  /** The id the sample carries as `data-sample`. */
  readonly id: string
  /** The paths to draw. */
  readonly layers: readonly PlotLayer[]
  /** Where the series ends. */
  readonly end: Point
  /** A box held at one moment, when the sample is of a moment; none when it is of the whole series. */
  readonly heldBox?: { readonly at: Point; readonly tone: Tone }
}

/**
 * A field pinned in one state, for the state key: the same drawing as the live lanes, with a box held where it is at one
 * moment instead of a box that moves. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The sample's id, its paths, its end and its held box.
 * @returns The sample.
 */
function Sample({ id, layers, end, heldBox }: SampleProps): ReactElement {
  return (
    <span className="block" data-sample={id}>
      <PathPlot
        className={SAMPLE_PLOT_CLASS}
        end={end}
        heldBox={heldBox}
        layers={layers}
        origin={ORIGIN}
      />
    </span>
  )
}

/**
 * The states of the additive animation specimen, named. The lanes above show each of them as it happens; here each is
 * held still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description:
      'Both boxes rest in the corner. The ring is where the series begins, and the dashed square is where it ends.',
    sample: (
      <Sample
        end={ORIGIN}
        heldBox={{ at: ORIGIN, tone: 'add' }}
        id="idle"
        layers={[]}
      />
    ),
  },
  {
    id: 'one-move',
    name: 'One move running',
    description:
      'One press, one move, in each lane. With a single move the two lanes agree: the box goes in a straight line.',
    sample: (
      <Sample
        end={RIGHT_AT_START.to}
        heldBox={{
          at: positionAt('add', ORIGIN, [RIGHT_AT_START], 400),
          tone: 'add',
        }}
        id="one-move"
        layers={[layerOf('add', 'add', [RIGHT_AT_START])]}
      />
    ),
  },
  {
    id: 'replace-jumps',
    name: 'Replace jumps',
    description:
      'A second press 0.4 s in. The new move starts from the place the first one ends at, so the box is drawn there at once: the white dots and the dashed line are the jump.',
    sample: (
      <Sample
        end={DOWN_WHILE_RUNNING.to}
        heldBox={{
          at: positionAt('replace', ORIGIN, TWO_PRESSES, 700),
          tone: 'replace',
        }}
        id="replace-jumps"
        layers={[layerOf('replace', 'replace', TWO_PRESSES)]}
      />
    ),
  },
  {
    id: 'add-carries-on',
    name: 'Add carries on',
    description:
      'The same two presses. The second move is added to the first, so the box bends its road and never jumps.',
    sample: (
      <Sample
        end={DOWN_WHILE_RUNNING.to}
        heldBox={{
          at: positionAt('add', ORIGIN, TWO_PRESSES, 700),
          tone: 'add',
        }}
        id="add-carries-on"
        layers={[layerOf('add', 'add', TWO_PRESSES)]}
      />
    ),
  },
  {
    id: 'settled',
    name: 'Settled',
    description:
      'Every move has ended. Both lanes stand at the same place, because the way two moves combine changes the road and never the ending.',
    sample: (
      <Sample
        end={DOWN_WHILE_RUNNING.to}
        id="settled"
        layers={[
          layerOf('replace', 'replace', TWO_PRESSES),
          layerOf('add', 'add', TWO_PRESSES),
        ]}
      />
    ),
  },
  {
    id: 'cut-to-the-end',
    name: 'Cut to the end',
    description:
      'With less motion asked for, no animation runs: each box goes straight to its end place. The dashed lines join the places it was put at, and both lanes end alike.',
    sample: (
      <Sample
        end={DOWN_WHILE_RUNNING.to}
        id="cut-to-the-end"
        layers={[
          layerOf('replace', 'cut', TWO_PRESSES),
          layerOf('add', 'cut', TWO_PRESSES),
        ]}
      />
    ),
  },
  {
    id: 'plain-fallback',
    name: 'Plain fallback',
    description:
      'A browser that has Web Animations but not composite add cannot add moves, so the Add lane cuts to the end (dashed) while the Replace lane still runs.',
    sample: (
      <Sample
        end={DOWN_WHILE_RUNNING.to}
        id="plain-fallback"
        layers={[
          layerOf('replace', 'replace', TWO_PRESSES),
          layerOf('add', 'cut', TWO_PRESSES),
        ]}
      />
    ),
  },
  {
    id: 'at-the-edge',
    name: 'At the edge',
    description:
      'The box stands at a wall, so a press that way has nothing to move: the button turns dashed and dim and keeps its place in the tab order.',
    sample: <ControlFace icon="next" label="Right" look="disabled" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: its border and its surface get lighter. A touch screen has no hover.',
    sample: <ControlFace icon="next" label="Right" look="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button: a white outline stands off its edge.',
    sample: <ControlFace icon="next" label="Right" look="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: it turns darker and its border brighter.',
    sample: <ControlFace icon="next" label="Right" look="press" />,
  },
]

/**
 * The key of the additive animation's states: a list with a pinned sample of each state beside its name and a sentence. The
 * lanes above it are the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a press re-renders the page on its own and leaves the key
 * alone. The specimen draws it under the lanes.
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
      intro="Every state of the two lanes, held still and named. Press the buttons above to see each one as it happens. A ring marks the start, a dashed square the end, and white dots a jump."
      states={NAMED_STATES}
    />
  )
})
