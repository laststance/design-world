import type { ReactElement } from 'react'

import { ScreenIcon } from '../shared/screen-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { TILE_TINTS } from './catalogue-class-names.ts'

/** A pinned card with its look held on by plain classes. */
function CardSample({ look }: { readonly look: string }): ReactElement {
  return (
    <div className="rounded-[28px] bg-neutral-50 p-3">
      <div
        className={`flex flex-col items-center gap-2 rounded-2xl border bg-white p-3 text-center ${look}`}
      >
        <span
          className={`grid size-10 place-items-center rounded-full ${TILE_TINTS[0]}`}
        >
          <ScreenIcon className="size-5" name="mail" />
        </span>
        <span className="text-sm font-semibold text-neutral-900">
          Amber Relay
        </span>
        <span className="line-clamp-2 text-xs text-neutral-600">
          Sends a short note to the right channel.
        </span>
      </div>
    </div>
  )
}

/** The states the key names, each held still by plain classes. */
export const CATALOGUE_STATES: readonly NamedState[] = [
  {
    id: 'card-rest',
    name: 'Card at rest',
    description:
      'A tinted tile, a name and three lines at most; every card is as tall as the next.',
    sample: <CardSample look="border-neutral-200" />,
  },
  {
    id: 'card-hover',
    name: 'Card under the pointer',
    description:
      'A darker edge on the whole card; a touch screen shows none of it.',
    sample: <CardSample look="border-neutral-400" />,
  },
  {
    id: 'card-focus',
    name: 'Keyboard focus',
    description:
      'A dark ring round the whole card, though the name inside it is what holds the focus.',
    sample: (
      <CardSample look="border-neutral-200 outline-2 outline-offset-2 outline-neutral-900" />
    ),
  },
  {
    id: 'category',
    name: 'Category chosen',
    description:
      'The chosen row is filled dark with white words; the others are plain.',
    sample: (
      <div className="flex flex-col gap-1 rounded-2xl bg-neutral-100 p-2 text-sm font-medium text-neutral-800">
        <span className="flex min-h-11 items-center rounded-lg bg-neutral-900 px-3 text-white">
          All
        </span>
        <span className="flex min-h-11 items-center rounded-lg px-3">
          Analytics
        </span>
      </div>
    ),
  },
  {
    id: 'no-results',
    name: 'No results',
    description:
      'A sentence that names the search and a button that clears it, where the cards were.',
    sample: (
      <div className="grid place-items-center gap-2 rounded-xl bg-neutral-50 p-4 text-center text-sm text-neutral-700">
        <span>No connector matches "zzzz".</span>
        <span className="rounded-lg border border-neutral-300 bg-white px-3 py-2 font-medium text-neutral-900">
          Clear search
        </span>
      </div>
    ),
  },
  {
    id: 'pager-first',
    name: 'First page',
    description:
      'Previous is dashed and dimmed and says it is disabled; it still takes the focus, so that the focus stays put.',
    sample: (
      <div className="flex items-center justify-center gap-3 rounded-2xl bg-neutral-100 p-2 text-sm font-medium text-neutral-900">
        <span className="grid size-11 place-items-center rounded-lg border border-dashed border-neutral-300 bg-white text-neutral-500">
          <ScreenIcon className="size-5" name="chevron-left" />
        </span>
        <span className="tabular-nums">Page 1 of 5</span>
        <span className="grid size-11 place-items-center rounded-lg border border-neutral-300 bg-white">
          <ScreenIcon className="size-5" name="chevron-right" />
        </span>
      </div>
    ),
  },
]
