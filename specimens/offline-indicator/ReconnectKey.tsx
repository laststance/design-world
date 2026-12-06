import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { SAMPLE_CLASS } from './class-names.ts'
import { NoSignalIcon, RetryIcon } from './ConnectionIcons.tsx'

/**
 * A small picture of the overlay held in one phase, for the key. It is a picture, so nothing in it takes focus, and its
 * icon does not turn.
 *
 * @param props - The phase and the line under the word.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SamplePhase phase="connecting" />
 * ```
 */
function SamplePhase({
  phase,
}: {
  readonly phase: 'disconnected' | 'connecting'
}): ReactElement {
  return (
    <span className={SAMPLE_CLASS}>
      {phase === 'connecting' ? (
        <RetryIcon className="size-7 text-neutral-300" isTurning={false} />
      ) : (
        <NoSignalIcon className="size-7 text-neutral-50" />
      )}
      <span
        className={`text-sm font-semibold ${phase === 'connecting' ? 'text-neutral-300' : 'text-neutral-50'}`}
      >
        {phase === 'connecting' ? 'Connecting…' : 'Disconnected'}
      </span>
      <span>Check your network. This page tries again by itself.</span>
    </span>
  )
}

/** The states of the overlay, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'connected',
    name: 'Connected',
    description:
      'No overlay: the dashboard is sharp and reachable, and a live region on the page says "Connected." when the overlay has just left.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <span className="text-sm font-semibold text-neutral-50">
          18 deployed
        </span>
        <span>No overlay, nothing inert</span>
      </span>
    ),
  },
  {
    id: 'disconnected',
    name: 'Disconnected',
    description:
      'The dashboard is blurred and dimmed past reading and inert. One block stands in the middle: a cut-signal icon, a bright word and a hint that never changes.',
    sample: <SamplePhase phase="disconnected" />,
  },
  {
    id: 'connecting',
    name: 'Connecting',
    description:
      'About every three seconds the page tries again on its own: the icon turns where motion is welcome and the word is a step dimmer. Try again now starts a try at once.',
    sample: <SamplePhase phase="connecting" />,
  },
  {
    id: 'reconnected',
    name: 'Reconnected',
    description:
      'The third try connects. The overlay leaves, the dashboard is sharp again, and focus that was on Try again now goes to the bar above, never to the page body.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <span className="text-sm font-semibold text-neutral-50">
          Connected.
        </span>
        <span>The overlay is gone</span>
      </span>
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'For a reader who asked for less motion the loop starts stopped on Disconnected and the icon never turns. Play the loop runs it on request.',
    sample: <SamplePhase phase="disconnected" />,
  },
  {
    id: 'paused',
    name: 'Paused',
    description:
      'Pause the loop stops the tries where they are, so that the words can be read as long as needed. The loop is a simulation: a real page keeps trying.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <span className="text-sm font-semibold text-neutral-50">
          Play the loop
        </span>
        <span>The tries wait</span>
      </span>
    ),
  },
]

/**
 * The key of the reconnect overlay's states: connected, disconnected, connecting, reconnected, reduced motion and
 * paused, each pinned and named.
 *
 * The reconnect overlay specimen draws it under its page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <ReconnectKey />
 * ```
 */
export function ReconnectKey(): ReactElement {
  return (
    <StateKeyList
      intro="The dashboard above is the real thing, and the loop is a simulation of a connection that drops. Each look of the overlay is held still here and named."
      states={NAMED_STATES}
    />
  )
}
