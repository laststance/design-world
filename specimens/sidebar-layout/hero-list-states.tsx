import type { ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

/** The glass ground a pinned sample stands on. */
const GROUND_CLASS =
  'grid place-items-center rounded-2xl bg-linear-to-br from-teal-700 via-cyan-800 to-indigo-950 p-4 text-white'

/** A pinned row of the source list with its look held on by plain classes. */
function RowSample({ look }: { readonly look: string }): ReactElement {
  return (
    // The ground's corner is 28px, so that the row at the real 16px radius, 12px in from the edge, sits in a concentric corner
    <div className="rounded-[1.75rem] bg-linear-to-br from-teal-700 via-cyan-800 to-indigo-950 p-3">
      <span
        className={`flex h-11 items-center gap-3 rounded-2xl px-3 text-sm font-medium ${look}`}
      >
        <ScreenIcon className="size-4" name="broom" />
        Caches
      </span>
    </div>
  )
}

/** A pinned round button: the same disc as the real one, with its look held on by plain classes. */
function DiscSample({
  look,
  words,
}: {
  readonly look: string
  readonly words: string
}): ReactElement {
  return (
    <div className={GROUND_CLASS}>
      <span
        className={`grid size-16 place-items-center rounded-full bg-white text-sm font-semibold text-teal-950 ${look}`}
      >
        {words}
      </span>
    </div>
  )
}

/** The states the key names, each held still by plain classes. */
export const HERO_LIST_STATES: readonly NamedState[] = [
  {
    id: 'row-hover',
    name: 'Row under the pointer',
    description:
      'A faint lighter ground on the row; a touch screen shows none of it.',
    sample: <RowSample look="bg-white/10" />,
  },
  {
    id: 'row-current',
    name: 'Current row',
    description:
      'A glass pill with a pale ring, marked for assistive technology as the current page.',
    sample: <RowSample look="bg-white/20 text-white ring-1 ring-white/35" />,
  },
  {
    id: 'disc-rest',
    name: 'Round button at rest',
    description:
      "One white disc with the destination's verb, the only bright control on the screen.",
    sample: <DiscSample look="" words="Scan" />,
  },
  {
    id: 'disc-focus',
    name: 'Keyboard focus',
    description: 'A white ring round the disc, drawn at once.',
    sample: (
      <DiscSample
        look="outline-2 outline-offset-2 outline-white"
        words="Scan"
      />
    ),
  },
  {
    id: 'disc-running',
    name: 'Running',
    description:
      'A ring fills round the disc while the run goes on, and the disc says Stop.',
    sample: (
      <div className={GROUND_CLASS}>
        <span className="relative grid size-16 place-items-center rounded-full bg-white text-sm font-semibold text-teal-950">
          Stop
          <svg
            aria-hidden="true"
            className="absolute -inset-1 size-18 -rotate-90"
            fill="none"
            viewBox="0 0 100 100"
          >
            <circle
              cx="50"
              cy="50"
              r="46"
              stroke="#5eead4"
              strokeDasharray="289"
              strokeDashoffset="150"
              strokeLinecap="round"
              strokeWidth="5"
            />
          </svg>
        </span>
      </div>
    ),
  },
  {
    id: 'finished',
    name: 'Finished',
    description:
      'The line under the greeting says what was found, and the disc offers to go again.',
    sample: (
      <div className={`${GROUND_CLASS} gap-1 text-center`}>
        <span className="text-sm font-medium">3.2 GB can go</span>
        <span className="mt-2 grid size-14 place-items-center rounded-full bg-white text-sm font-semibold text-teal-950">
          Again
        </span>
      </div>
    ),
  },
]
