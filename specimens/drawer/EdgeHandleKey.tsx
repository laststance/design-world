import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_FOCUS_CLASS,
  PINNED_HOVER_CLASS,
  PINNED_PRESS_CLASS,
} from './edge-handle-class-names.ts'

/** What {@link SampleLayout} draws. */
interface SampleLayoutProps {
  /** Whether the drawer is out in the picture. */
  readonly isOut: boolean
}

/**
 * The window of the hub drawn small, for the key: the stage, the drawer (while it is out), the handle and the hub, each
 * a plain block. The handle sits on the hub's edge while the drawer is back, and on the drawer's outer edge once it is
 * out, with its chevron turned.
 *
 * @param props - Whether the drawer is out.
 * @returns The small window.
 *
 * @example
 * ```tsx
 * <SampleLayout isOut />
 * ```
 */
function SampleLayout({ isOut }: SampleLayoutProps): ReactElement {
  return (
    <span className="relative flex h-24 w-full overflow-hidden rounded-lg border border-white/10 bg-gradient-to-b from-indigo-950 to-neutral-950">
      <span className="flex-1" />
      <span
        className={`my-0 block w-1/3 border-l border-white/10 bg-neutral-800 ${isOut ? '' : 'hidden'}`}
      />
      <span className="block w-1/3 border-l border-white/10 bg-neutral-900" />
      <span
        className={`absolute top-1/2 grid h-8 w-4 -translate-y-1/2 place-items-center rounded-l-md border border-r-0 border-white/20 bg-neutral-800 ${isOut ? 'right-2/3' : 'right-1/3'}`}
      >
        <svg
          className={`size-3 fill-none stroke-neutral-100 stroke-2 ${isOut ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
        >
          <path
            d="m15 6-6 6 6 6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  )
}

/** What {@link SampleHandle} draws. */
interface SampleHandleProps {
  /** The classes that hold one state on: a hover, a ring or a press. */
  readonly pinned: string
}

/**
 * The edge handle pinned in one state, for the key: the same face as the real one, with the state held on by plain
 * classes instead of by the pointer, the keyboard or a press.
 *
 * @param props - The classes that hold the state.
 * @returns The sample handle.
 *
 * @example
 * ```tsx
 * <SampleHandle pinned="outline-2 outline-offset-2 outline-white" />
 * ```
 */
function SampleHandle({ pinned }: SampleHandleProps): ReactElement {
  return (
    <span
      className={`grid h-16 w-6 place-items-center rounded-l-xl border border-r-0 border-white/20 bg-neutral-800 ${pinned}`}
    >
      <svg
        className="size-4 fill-none stroke-neutral-100 stroke-2"
        viewBox="0 0 24 24"
      >
        <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

/** The states of the hub, the handle and the drawer, named. The window above is the real thing; here each is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'back',
    name: 'Drawer back',
    description:
      'The drawer waits behind the hub. Its handle stands on the hub edge with its chevron pointing at the stage.',
    sample: <SampleLayout isOut={false} />,
  },
  {
    id: 'out',
    name: 'Drawer out',
    description:
      'The drawer has slid over the stage and the handle has travelled with its outer edge. The chevron has turned round, and the hub is still all there.',
    sample: <SampleLayout isOut />,
  },
  {
    id: 'hover',
    name: 'Handle, hover',
    description:
      'A mouse over the handle lightens it. A touch screen has no hover.',
    sample: <SampleHandle pinned={PINNED_HOVER_CLASS} />,
  },
  {
    id: 'focus',
    name: 'Handle, focus',
    description:
      'The keyboard is on the handle: a white ring stands 2px off it, and Enter or Space flips the drawer.',
    sample: <SampleHandle pinned={PINNED_FOCUS_CLASS} />,
  },
  {
    id: 'press',
    name: 'Handle, press',
    description: 'A pressed handle darkens, which a hover does not do.',
    sample: <SampleHandle pinned={PINNED_PRESS_CLASS} />,
  },
  {
    id: 'section',
    name: 'Section open',
    description:
      'A row of the drawer opens on its own, and its chevron turns. The row below it stays shut until it is pressed.',
    sample: (
      <span className="grid gap-1 text-sm text-neutral-100">
        <span className="flex min-h-10 items-center justify-between rounded-xl bg-white/5 px-3 font-semibold">
          Leaderboard
          <svg
            className="size-4 shrink-0 rotate-180 fill-none stroke-current stroke-2"
            viewBox="0 0 24 24"
          >
            <path
              d="m6 9 6 6 6-6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="rounded-xl bg-white/5 px-3 py-2">Pebble 120</span>
      </span>
    ),
  },
]

/**
 * The key of the edge-handle specimen's states, drawn under its window: each look held still beside its name and one
 * sentence.
 *
 * The specimen renders it after the app's region.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <EdgeHandleKey />
 * ```
 */
export function EdgeHandleKey(): ReactElement {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12">
      <StateKeyList
        intro="The hub above is the real thing: press the handle or a tile. Each look below is held still beside its name."
        states={NAMED_STATES}
      />
    </div>
  )
}
