import type { ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

/**
 * The ground a pinned sample stands on: the sidebar's own colour. Its corner is 16px, so that a row at the real 8px
 * radius, 8px in from the edge, sits in a concentric corner (8px + 8px).
 */
const SAMPLE_GROUND_CLASS =
  'flex flex-col gap-0.5 rounded-2xl bg-neutral-900 p-2 text-sm text-neutral-200'

/** A pinned row: the same shape as a real one, with the state held on by plain classes. */
const SAMPLE_ROW_CLASS = 'flex min-h-10 items-center gap-2 rounded-lg px-2'

/**
 * A sample of a group row and, when it is open, two of its pages on the guide line.
 *
 * @param props - Whether the group is open, which page is current, and a pinned look of the row.
 * @returns The sample.
 */
function GroupSample({
  isOpen,
  rowLook = '',
  currentPage = '',
}: {
  readonly isOpen: boolean
  readonly rowLook?: string
  readonly currentPage?: string
}): ReactElement {
  return (
    <div className={SAMPLE_GROUND_CLASS}>
      <div className={`${SAMPLE_ROW_CLASS} ${rowLook}`}>
        <ScreenIcon className="size-4 shrink-0" name="layers" />
        <span className="flex-1">Pipelines</span>
        <ScreenIcon
          className="size-4 shrink-0 text-neutral-400"
          name={isOpen ? 'chevron-down' : 'chevron-right'}
        />
      </div>
      {isOpen ? (
        <div className="my-0.5 ml-4 flex flex-col gap-0.5 border-l border-white/15 pl-2">
          {['Runs', 'Schedules'].map((page) => (
            <span
              className={`${SAMPLE_ROW_CLASS} px-3 ${page === currentPage ? 'bg-white/10 font-medium text-white shadow-[inset_2px_0_0_var(--color-sky-400)]' : 'text-neutral-300'}`}
              key={page}
            >
              {page}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** The states the key names, each held still by plain classes. */
export const GROUPED_SIDEBAR_STATES: readonly NamedState[] = [
  {
    id: 'folded',
    name: 'Group folded',
    description: "A right chevron, and none of the group's pages in view.",
    sample: <GroupSample isOpen={false} />,
  },
  {
    id: 'open',
    name: 'Group open',
    description:
      'A down chevron, and the pages in place under the row on a thin guide line.',
    sample: <GroupSample isOpen />,
  },
  {
    id: 'current',
    name: 'Current page',
    description:
      'A lighter ground, heavier white words and a bar at the start, so that colour is not the only mark.',
    sample: <GroupSample currentPage="Schedules" isOpen />,
  },
  {
    id: 'hover',
    name: 'Row under the pointer',
    description:
      'A lighter ground on the row; a touch screen shows none of it.',
    sample: <GroupSample isOpen={false} rowLook="bg-white/10 text-white" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description: 'A white ring round the row, drawn at once.',
    sample: (
      <GroupSample
        isOpen={false}
        rowLook="outline-2 outline-offset-2 outline-white"
      />
    ),
  },
  {
    id: 'hidden',
    name: 'Sidebar hidden',
    description:
      'The toggle and the breadcrumb stay, and the page takes the whole width.',
    sample: (
      <div className="flex items-center gap-2 rounded-lg bg-neutral-950 p-2 text-sm text-neutral-300 ring-1 ring-white/10">
        <ScreenIcon className="size-5" name="sidebar" />
        <span>Pipelines</span>
        <ScreenIcon className="size-4 text-neutral-500" name="chevron-right" />
        <span className="font-medium text-white">Schedules</span>
      </div>
    ),
  },
]
