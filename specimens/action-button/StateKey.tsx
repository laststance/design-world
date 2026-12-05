import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  METER_TRACK_CLASS,
  MINI_FILL_CLASS,
  MINI_METER_CLASS,
  MINI_SCREEN_CLASS,
} from './class-names.ts'

/** What {@link MiniScreen} draws. */
interface MiniScreenProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The small heading line of the screen. */
  readonly title: string
  /** The line of words the screen shows in this state. */
  readonly text: string
  /** How far the hold meter is filled, or `null` for a screen with no meter. */
  readonly meter: keyof typeof MINI_METER_CLASS | null
}

/**
 * A made-up screen pinned in one state, for the key: a heading line, the words the state puts on the screen and, for the
 * phone, the hold meter at the width the state holds it. It is a picture, so it holds nothing that takes focus.
 *
 * Both keys draw their samples with it.
 *
 * @param props - The sample's id, its two lines and its meter.
 * @returns The sample.
 */
function MiniScreen({ id, title, text, meter }: MiniScreenProps): ReactElement {
  return (
    <span className={MINI_SCREEN_CLASS} data-sample={id}>
      <span className="text-neutral-400">{title}</span>
      <span className="font-semibold">{text}</span>
      {meter === null ? null : (
        <span className={METER_TRACK_CLASS}>
          <span className={`${MINI_FILL_CLASS} ${MINI_METER_CLASS[meter]}`} />
        </span>
      )}
    </span>
  )
}

/** The states of the phone's key, named, each with its screen pinned in that state. */
const PHONE_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description:
      'Nothing is held. The screen invites a hold, and the meter is empty.',
    sample: (
      <MiniScreen
        id="idle"
        meter="empty"
        text="Hold the key"
        title="Silence ringer"
      />
    ),
  },
  {
    id: 'holding',
    name: 'Holding',
    description:
      'The key is held down and the meter fills. Let go before it is full and nothing runs.',
    sample: (
      <MiniScreen
        id="holding"
        meter="half"
        text="Keep holding"
        title="Silence ringer"
      />
    ),
  },
  {
    id: 'ran',
    name: 'Ran',
    description:
      'The hold lasted long enough. The action ran, and the screen says what it did.',
    sample: (
      <MiniScreen
        id="ran"
        meter="full"
        text="Ringer is silent"
        title="Silence ringer"
      />
    ),
  },
  {
    id: 'too-short',
    name: 'Released too soon',
    description:
      'The key came up before the meter filled. Nothing ran, and the screen says so.',
    sample: (
      <MiniScreen
        id="too-short"
        meter="empty"
        text="Nothing ran"
        title="Silence ringer"
      />
    ),
  },
  {
    id: 'reassigned',
    name: 'Set to another action',
    description:
      'A different action was picked in the settings. The key runs that one from now on.',
    sample: (
      <MiniScreen
        id="reassigned"
        meter="empty"
        text="Set to Start timer"
        title="Start timer"
      />
    ),
  },
]

/** The states of the watch's key, named, each with its screen pinned in that state. */
const WATCH_STATES: readonly NamedState[] = [
  {
    id: 'ready',
    name: 'Ready',
    description:
      'No workout runs. One press of the Action button starts the one that is chosen.',
    sample: (
      <MiniScreen id="ready" meter={null} text="Ready" title="Start run" />
    ),
  },
  {
    id: 'running',
    name: 'Running',
    description:
      'The first press started the workout. The End button on the screen is now live.',
    sample: (
      <MiniScreen id="running" meter={null} text="Running" title="Start run" />
    ),
  },
  {
    id: 'marked',
    name: 'Secondary function',
    description:
      'A later press does the secondary function, here a mark. It supports the workout and does not stop it.',
    sample: (
      <MiniScreen
        id="marked"
        meter={null}
        text="Mark segment 1"
        title="Start run"
      />
    ),
  },
  {
    id: 'paused',
    name: 'Paused',
    description:
      'Both keys together pause the workout. A press of the Action button alone does nothing now, and both again carry on.',
    sample: (
      <MiniScreen id="paused" meter={null} text="Paused" title="Start run" />
    ),
  },
  {
    id: 'ended',
    name: 'Ended from the screen',
    description:
      'The workout is stopped with the End button on the screen, not with the key.',
    sample: (
      <MiniScreen
        id="ended"
        meter={null}
        text="Workout ended"
        title="Start run"
      />
    ),
  },
]

/**
 * The key of the phone's states: a list with a pinned sample of each state beside its name and a sentence. The phone
 * above it is the real thing; this is the page naming what each look is. Nothing in it changes, so it is memoised.
 *
 * The phone variant draws it under the device.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <PhoneStateKey />
 * ```
 */
export const PhoneStateKey = memo(function PhoneStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the phone's key, held still and named. Hold the orange key above to see each one as it happens."
      states={PHONE_STATES}
    />
  )
})

/**
 * The key of the watch's states: a list with a pinned sample of each state beside its name and a sentence. The watch
 * above it is the real thing; this is the page naming what each look is. Nothing in it changes, so it is memoised.
 *
 * The watch variant draws it under the device.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <WatchStateKey />
 * ```
 */
export const WatchStateKey = memo(function WatchStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the watch's key, held still and named. Press the orange key above to see each one as it happens."
      states={WATCH_STATES}
    />
  )
})
