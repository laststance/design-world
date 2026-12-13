import type { ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

/**
 * A pinned row with its look held on by plain classes; the three buttons show or hide with it. The row is named by a
 * short title ("Tide tables"): in a column of the key, 100px wide at 1280px beside three buttons, the live row's title
 * broke over two lines, where the live row holds it on one (`pr279-dr-101`, `pr279-wd-103`).
 */
function RowSample({
  look,
  hasActions,
  hasTip = false,
  hasRing = false,
}: {
  readonly look: string
  readonly hasActions: boolean
  readonly hasTip?: boolean
  readonly hasRing?: boolean
}): ReactElement {
  return (
    <div className="rounded-[20px] bg-stone-950 p-2 pt-8">
      <div
        className={`relative flex min-h-14 items-center gap-3 rounded-xl px-2 ${look}`}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded bg-white/10 text-stone-200">
          <ScreenIcon className="size-5" name="globe" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium text-stone-100">
            Tide tables
          </span>
          <span className="text-xs text-stone-400">Web page</span>
        </span>
        {/* At rest the buttons follow the reader's pointer as the live row's do: drawn on a touch screen and a narrow one */}
        <span
          className={`flex items-center ${hasActions ? '' : 'opacity-0 max-sm:opacity-100 any-pointer-coarse:opacity-100'}`}
        >
          <span className="grid size-9 place-items-center text-stone-300">
            <ScreenIcon className="size-5" name="send" />
          </span>
          <span className="grid size-9 place-items-center text-stone-300">
            <ScreenIcon className="size-5" name="pencil" />
          </span>
          <span
            className={`relative grid size-9 place-items-center rounded-lg text-stone-300 ${hasRing ? 'outline-2 outline-offset-2 outline-white' : ''}`}
          >
            <ScreenIcon className="size-5" name="trash" />
            {hasTip ? (
              <span className="absolute -top-8 right-0 rounded-md bg-stone-100 px-2 py-1 text-xs font-medium whitespace-nowrap text-stone-950">
                Remove from Reading
              </span>
            ) : null}
          </span>
        </span>
      </div>
    </div>
  )
}

/** The states the key names, each held still by plain classes. */
export const RESOURCE_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Row at rest',
    description:
      'A tile for its kind, the name and the kind in grey. With a mouse the three buttons come when the row is reached; on a touch screen or a narrow screen they stand on every row.',
    sample: <RowSample hasActions={false} look="" />,
  },
  {
    id: 'hover',
    name: 'Row under the pointer',
    description:
      'A faint ground, the three buttons, and a tooltip on the one pointed at that names the list it acts on.',
    sample: <RowSample hasActions hasTip look="bg-white/5" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus in the row',
    description:
      'The buttons show as soon as any of them has the focus, and a white ring marks the one that does.',
    sample: <RowSample hasActions hasRing look="bg-white/5" />,
  },
  {
    id: 'toast',
    name: 'Removed, with Undo',
    description:
      'No question was asked: the row went at once and a message with Undo stands under the list for eight seconds, longer while it is hovered or focused.',
    sample: (
      <div className="flex items-center gap-2 rounded-[13px] border border-white/15 bg-stone-800 py-1 pr-1 pl-4 text-sm text-stone-100">
        <span className="flex-1">Removed Tide tables</span>
        <span className="flex min-h-10 items-center gap-2 rounded-lg bg-amber-300 px-3 font-semibold text-stone-950">
          <ScreenIcon className="size-4" name="undo" />
          Undo
        </span>
      </div>
    ),
  },
  {
    id: 'empty',
    name: 'Empty section',
    description:
      'A dashed zone with a sentence, so that a section with nothing in it is still a place.',
    sample: (
      <p className="rounded-xl border border-dashed border-white/25 px-4 py-5 text-center text-sm text-stone-300">
        Nothing in Archive yet. Add a resource, or use the section menu to add a
        note.
      </p>
    ),
  },
  {
    id: 'popover',
    name: 'Add resource popover',
    description:
      'A list of sources at the start and what the chosen one offers at the end, each with its own Add button.',
    sample: (
      <div className="flex overflow-hidden rounded-[13px] border border-white/15 bg-stone-900 text-xs text-stone-100">
        <div className="flex w-20 flex-col gap-1 border-r border-white/10 p-1.5">
          <span className="rounded-md bg-white/10 px-2 py-1 font-medium text-white">
            Open
          </span>
          <span className="px-2 py-1 text-stone-300">Saved</span>
        </div>
        <div className="flex flex-1 flex-col gap-1 p-1.5">
          <span className="flex items-center justify-between px-1">
            Harbour tide chart
            <span className="rounded-md border border-white/20 px-2 py-0.5">
              Add
            </span>
          </span>
        </div>
      </div>
    ),
  },
]
