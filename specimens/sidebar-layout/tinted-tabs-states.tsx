import type { ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { SPACE_TINT } from './tinted-tabs-class-names.ts'

/**
 * The ground of a pinned sample: the Work space's tint. Its corner is 20px, so that a row at the real 12px radius, 8px
 * in from the edge, sits in a concentric corner (12px + 8px).
 */
const GROUND_CLASS =
  'flex flex-col gap-0.5 rounded-[1.25rem] bg-indigo-950 p-2 text-sm text-neutral-100'

/** A pinned row of the tab list, with its look held on by plain classes. */
function RowSample({
  look,
  label,
  icon,
}: {
  readonly look: string
  readonly label: string
  readonly icon: 'file' | 'folder'
}): ReactElement {
  return (
    <div className={GROUND_CLASS}>
      <div
        className={`flex min-h-10 items-center gap-2 rounded-xl px-2 ${look}`}
      >
        <ScreenIcon className="size-4 shrink-0" name={icon} />
        <span>{label}</span>
      </div>
    </div>
  )
}

/** The states the key names, each held still by plain classes. */
export const TINTED_TABS_STATES: readonly NamedState[] = [
  {
    id: 'row-hover',
    name: 'Tab under the pointer',
    description:
      'A lighter ground on the row; a touch screen shows none of it.',
    sample: <RowSample icon="file" label="Plan board" look="bg-white/15" />,
  },
  {
    id: 'active',
    name: 'Tab on screen',
    description:
      'A lit ground and heavier words, marked for assistive technology as the current tab.',
    sample: (
      <RowSample
        icon="file"
        label="Roadmap"
        look="bg-white/25 font-medium text-white"
      />
    ),
  },
  {
    id: 'folder-open',
    name: 'Folder open',
    description:
      "A down chevron and the folder's tabs on a guide line under the row.",
    sample: (
      <div className={GROUND_CLASS}>
        <div className="flex min-h-10 items-center gap-2 px-2">
          <ScreenIcon className="size-4" name="folder" />
          <span className="flex-1 font-medium">Launch week</span>
          <ScreenIcon className="size-4" name="chevron-down" />
        </div>
        <div className="ml-3 border-l border-white/20 pl-1">
          <div className="flex min-h-10 items-center gap-2 px-2">
            <ScreenIcon className="size-4" name="file" />
            <span>Plan board</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'folder-folded',
    name: 'Folder folded',
    description: 'A right chevron and none of its tabs.',
    sample: (
      <div className={GROUND_CLASS}>
        <div className="flex min-h-10 items-center gap-2 px-2">
          <ScreenIcon className="size-4" name="folder" />
          <span className="flex-1 font-medium">References</span>
          <ScreenIcon className="size-4" name="chevron-right" />
        </div>
      </div>
    ),
  },
  {
    id: 'pinned',
    name: 'Pinned slots',
    description:
      'A filled tile for a pinned tab, ringed in white while it is on screen, beside an empty dashed slot.',
    sample: (
      // The ground's corner is 20px, so that the tiles at the real 12px radius, 8px in from the edge, sit in a concentric corner
      <div className="grid grid-cols-2 gap-2 rounded-[1.25rem] bg-indigo-950 p-2">
        <span className="grid h-14 place-items-center rounded-xl bg-white/30 text-white shadow-[inset_0_0_0_2px_white]">
          <ScreenIcon className="size-5" name="mail" />
        </span>
        <span className="h-14 rounded-xl border border-dashed border-white/30" />
      </div>
    ),
  },
  {
    id: 'tints',
    name: 'Space chosen',
    description:
      'The sidebar takes the tint of the space whose dot is chosen: Work, Home or Trips.',
    sample: (
      <div className="flex gap-2">
        {(['work', 'home', 'trips'] as const).map((id) => (
          <span
            className={`h-14 flex-1 rounded-xl ring-1 ring-white/20 ${SPACE_TINT[id].sidebar}`}
            key={id}
          />
        ))}
      </div>
    ),
  },
]
