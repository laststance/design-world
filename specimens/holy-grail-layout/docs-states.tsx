import type { ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { INLINE_CODE_CLASS } from './docs-class-names.ts'

/** The ground a pinned sample stands on: the docs screen's own. */
const GROUND_CLASS =
  'flex flex-col gap-0.5 rounded-lg bg-slate-950 p-2 text-sm text-slate-200'

/** A pinned row of the tree with its look held on by plain classes. */
function RowSample({
  look,
  label,
  icon,
}: {
  readonly look: string
  readonly label: string
  readonly icon?: 'chevron-right' | 'chevron-down'
}): ReactElement {
  return (
    <div className={GROUND_CLASS}>
      <div
        className={`flex min-h-10 items-center gap-2 rounded-lg px-2 ${look}`}
      >
        {icon === undefined ? null : (
          <ScreenIcon className="size-4 text-slate-400" name={icon} />
        )}
        {label}
      </div>
    </div>
  )
}

/** The states the key names, each held still by plain classes. */
export const DOCS_STATES: readonly NamedState[] = [
  {
    id: 'group-folded',
    name: 'Group folded',
    description:
      "A right chevron before the name and none of the group's pages in view.",
    sample: <RowSample icon="chevron-right" label="History" look="" />,
  },
  {
    id: 'group-open',
    name: 'Group open',
    description: 'A down chevron, and the pages on a thin rule under the row.',
    sample: (
      <div className={GROUND_CLASS}>
        <div className="flex min-h-10 items-center gap-2 px-2">
          <ScreenIcon className="size-4 text-slate-400" name="chevron-down" />
          Importing
        </div>
        <div className="ml-3 border-l border-white/15 pl-2">
          <div className="flex min-h-10 items-center px-2">From a file</div>
        </div>
      </div>
    ),
  },
  {
    id: 'current',
    name: 'Current page',
    description:
      'Teal, heavier words and a bar at the start, so that the colour is not the only mark.',
    sample: (
      <RowSample
        label="Adopting an existing ledger"
        look="font-semibold text-teal-300 shadow-[inset_2px_0_0_var(--color-teal-300)]"
      />
    ),
  },
  {
    id: 'heading-read',
    name: 'Heading being read',
    description:
      'The outline marks the heading nearest the top of the article the same way, and follows the scroll.',
    sample: (
      <RowSample
        label="Marking the import"
        look="font-semibold text-teal-300 shadow-[inset_2px_0_0_var(--color-teal-300)]"
      />
    ),
  },
  {
    id: 'note',
    name: 'Quiet note',
    description: 'A grey bar at the start and soft words; it can be skipped.',
    sample: (
      <div className="rounded-r-lg border-l-4 border-slate-500 bg-slate-900 px-4 py-3 text-sm text-slate-300">
        <strong className="text-slate-100">Note:</strong> A practice ledger can
        be wiped.
      </div>
    ),
  },
  {
    id: 'warning',
    name: 'Warning',
    description:
      'An orange frame, an icon and the word Warning, so that its weight is said in words and not in colour alone.',
    sample: (
      <div className="rounded-xl border-2 border-amber-500 bg-amber-950/40 px-4 py-3 text-sm text-slate-100">
        <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-amber-300 uppercase">
          <ScreenIcon className="size-5" name="warning" />
          Warning
        </p>
        <p className="mt-1">
          Use <code className={INLINE_CODE_CLASS}>tally copy</code> for those.
        </p>
      </div>
    ),
  },
]
