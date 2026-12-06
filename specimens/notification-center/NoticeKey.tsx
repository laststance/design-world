import type { ReactElement } from 'react'

import { CloseIcon } from '../shared/overlay-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_CLASS,
  SAMPLE_MARK_CLASS,
  SAMPLE_ROW_CLASS,
  UNREAD_DOT_CLASS,
} from './class-names.ts'
import { NoticeIcon } from './NoticeIcons.tsx'

/**
 * A small bell as the rail draws it, held in one look, for the key.
 *
 * @param props - Whether the panel is open (a lighter ground and a bright edge) and whether anything is unread (the dot).
 * @returns The bell.
 *
 * @example
 * ```tsx
 * <SampleBell hasDot isOpen={false} />
 * ```
 */
function SampleBell({
  isOpen,
  hasDot,
}: {
  readonly isOpen: boolean
  readonly hasDot: boolean
}): ReactElement {
  return (
    <span
      className={`relative inline-flex size-11 shrink-0 items-center justify-center rounded-full border text-neutral-100 ${isOpen ? 'border-white/60 bg-white/20' : 'border-white/15 bg-white/5'}`}
    >
      <NoticeIcon name="bell" />
      {hasDot ? <span className={UNREAD_DOT_CLASS} /> : null}
    </span>
  )
}

/**
 * A row of a sample: the round mark, a title and a status, and the date or the removal control at the end.
 *
 * @param props - The title, what stands at the end and whether the row is lit as under the pointer.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <SampleRow end="Today" title="Weekly summary" />
 * ```
 */
function SampleRow({
  title,
  end,
  isLit = false,
}: {
  readonly title: string
  readonly end: ReactElement | string
  readonly isLit?: boolean
}): ReactElement {
  return (
    <span className={`${SAMPLE_ROW_CLASS} ${isLit ? 'bg-white/10' : ''}`}>
      <span className={SAMPLE_MARK_CLASS}>
        <NoticeIcon className="size-4" name="task" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium text-neutral-50">{title}</span>
        <span className="text-neutral-400">Report, completed</span>
      </span>
      <span className="shrink-0 text-neutral-300">{end}</span>
    </span>
  )
}

/** The states of the bell and its panel, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'The bell stands at the foot of the rail. A dot says something is unread, and the name says how many, since a dot is a picture.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <SampleBell hasDot isOpen={false} />
      </span>
    ),
  },
  {
    id: 'open',
    name: 'Opened from the bell',
    description:
      'The bell keeps a lighter ground and a bright edge while its panel is open, and says aria-expanded. The panel stands beside the rail and stays inside the window.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <SampleBell hasDot isOpen />
      </span>
    ),
  },
  {
    id: 'row-hover',
    name: 'Row hover',
    description:
      'Under the pointer, and with the keyboard inside the row, the date gives its place to a removal control. A finger has the control always and finds the date in the status line.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <SampleRow
          end={<CloseIcon className="size-4" />}
          isLit
          title="Weekly summary is ready"
        />
      </span>
    ),
  },
  {
    id: 'tooltip',
    name: 'Header tooltip',
    description:
      'The two icons of the header show their names after a short wait, on hover and on keyboard focus.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <span className="inline-flex w-fit rounded-md bg-neutral-100 px-2 py-1 font-medium text-neutral-950">
          Mark all as read
        </span>
        <span className="inline-flex size-9 items-center justify-center rounded-full bg-white/10">
          <NoticeIcon name="check-all" />
        </span>
      </span>
    ),
  },
  {
    id: 'dialog',
    name: 'Dialog over the dimmed panel',
    description:
      'The settings icon opens a dialog, never a form inside the panel. The panel stays under the dimmed layer, Escape closes only the dialog, and focus returns to the icon.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <span className="rounded-md bg-black/60 p-2 text-neutral-400">
          Notifications
        </span>
        <span className="rounded-lg border border-white/10 bg-neutral-900 p-2 text-neutral-50">
          Choose what rings the bell
        </span>
      </span>
    ),
  },
  {
    id: 'empty',
    name: 'Empty list',
    description:
      'With every notice removed the list says the reader is all caught up and offers to bring the samples back.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <span className="text-center text-neutral-300">
          You are all caught up.
        </span>
      </span>
    ),
  },
  {
    id: 'sheet',
    name: 'Narrow window',
    description:
      'Under 640 px the panel opens above the bell instead of beside it and is as wide as the window less two gutters.',
    sample: (
      <span className={SAMPLE_CLASS}>
        <SampleRow end="Today" title="Weekly summary is ready" />
        <SampleBell hasDot isOpen />
      </span>
    ),
  },
]

/**
 * The key of the notification center's states: closed, opened from the bell, a row in hover, a header tooltip, the dialog
 * over the dimmed panel, the empty list and the narrow sheet, each pinned and named.
 *
 * The notification center specimen draws it under its window.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <NoticeKey />
 * ```
 */
export function NoticeKey(): ReactElement {
  return (
    <StateKeyList
      intro="The window above is the real thing. Each look of the bell and its panel is held still here and named."
      layout="samples-above"
      states={NAMED_STATES}
    />
  )
}
