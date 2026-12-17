import type { ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

/** A pinned app card with its look held on by plain classes. */
function CardSample({
  look,
  isStarred = false,
}: {
  readonly look: string
  readonly isStarred?: boolean
}): ReactElement {
  return (
    <div className="rounded-[28px] bg-neutral-100 p-3">
      <div
        className={`flex flex-col gap-2 rounded-2xl border bg-white p-4 ${look}`}
      >
        <div className="flex items-start justify-between">
          <span className="grid size-10 place-items-center rounded-xl bg-violet-100 text-violet-700">
            <ScreenIcon className="size-5" name="book" />
          </span>
          <span
            className={`grid size-9 place-items-center ${isStarred ? 'text-amber-600' : 'text-neutral-700'}`}
          >
            <ScreenIcon className="size-5" isFilled={isStarred} name="star" />
          </span>
        </div>
        <span className="text-sm font-semibold text-neutral-950">
          Woadplinth
        </span>
        <span className="rounded-xl bg-neutral-100 py-2 text-center text-sm font-medium text-neutral-900">
          Open
        </span>
      </div>
    </div>
  )
}

/** The states the key names, each held still by plain classes. */
export const LAUNCHER_STATES: readonly NamedState[] = [
  {
    id: 'card-rest',
    name: 'Card at rest',
    description:
      'A tinted tile, a star, the name and a full-width Open button.',
    sample: <CardSample look="border-neutral-200" />,
  },
  {
    id: 'card-hover',
    name: 'Card under the pointer',
    description:
      'A darker edge and a grey ring round the whole card; a touch screen shows none of it.',
    sample: <CardSample look="border-neutral-400 ring-2 ring-neutral-300" />,
  },
  {
    id: 'card-focus',
    name: 'Keyboard focus in the card',
    description:
      'A near-black ring round the whole card while its star or its Open button has the focus.',
    sample: <CardSample look="border-neutral-200 ring-2 ring-neutral-900" />,
  },
  {
    id: 'starred',
    name: 'Star pressed',
    description:
      'The star is filled and amber, and the toggle says it is pressed.',
    sample: <CardSample isStarred look="border-neutral-200" />,
  },
  {
    id: 'nav-open',
    name: 'Navigation group open',
    description:
      "A down chevron and the group's rows on a thin rule under it; the count chip stays at the end.",
    sample: (
      <div className="rounded-xl bg-white p-2 text-sm font-medium text-neutral-800 ring-1 ring-neutral-200">
        <div className="flex min-h-10 items-center gap-3 px-3">
          <ScreenIcon className="size-5" name="grid" />
          <span className="flex-1">Apps</span>
          <span className="rounded-full border border-neutral-300 px-2 text-xs">
            3
          </span>
          <ScreenIcon className="size-4 text-neutral-600" name="chevron-down" />
        </div>
        <div className="ml-6 border-l border-neutral-200 pl-2 font-normal">
          <div className="flex min-h-10 items-center px-3">Recent apps</div>
        </div>
      </div>
    ),
  },
  {
    id: 'tab-chosen',
    name: 'Tab chosen',
    description:
      'The chosen segment is a raised white tab on the grey track; the others are plain words.',
    sample: (
      <div className="flex gap-1 rounded-xl bg-neutral-200 p-1 text-sm font-medium text-neutral-800">
        <span className="flex min-h-10 flex-1 items-center justify-center rounded-lg bg-white text-neutral-950 shadow-sm">
          Home
        </span>
        <span className="flex min-h-10 flex-1 items-center justify-center rounded-lg">
          Apps
        </span>
      </div>
    ),
  },
]
