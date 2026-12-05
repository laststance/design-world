import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

/** The diamond of a gem in a pinned state: the same face as the live gem, with the state held on by plain classes. */
const SAMPLE_GEM_CLASS = 'inline-block size-5 rotate-45 rounded-sm border-2'

/** The pinned looks of a gem. */
const PINNED_GEM_CLASS = {
  unread: 'border-neutral-400 bg-neutral-900',
  hover: 'border-white bg-neutral-900',
  focus:
    'border-neutral-400 bg-neutral-900 outline-2 outline-offset-4 outline-white',
  marked: 'border-fuchsia-300 bg-fuchsia-400',
} as const

/**
 * Draws a gem held in one state.
 *
 * @param props - The pinned look.
 * @param props.pinned - A key of the pinned looks.
 * @returns The sample gem.
 */
function SampleGem({
  pinned,
}: {
  readonly pinned: keyof typeof PINNED_GEM_CLASS
}): ReactElement {
  return (
    <span className="grid h-11 place-items-center">
      <span className={`${SAMPLE_GEM_CLASS} ${PINNED_GEM_CLASS[pinned]}`} />
    </span>
  )
}

/** The states of the combo page, named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'unread',
    name: 'Unread',
    description: 'An empty diamond: the block has not been marked.',
    sample: <SampleGem pinned="unread" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description: 'The pointer is over the gem: its edge turns white.',
    sample: <SampleGem pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description: 'The keyboard is on the gem: a white outline stands off it.',
    sample: <SampleGem pinned="focus" />,
  },
  {
    id: 'marked',
    name: 'Marked',
    description:
      'A filled diamond, and the count and the combo grow. A burst shows once, only when motion is allowed.',
    sample: <SampleGem pinned="marked" />,
  },
  {
    id: 'combo-running',
    name: 'Combo running',
    description:
      'The bar says "Combo ×3" and a line runs down the ten seconds left; the status line says it in words.',
    sample: <span className="text-sm font-semibold">Combo ×3</span>,
  },
  {
    id: 'combo-ended',
    name: 'Combo ended',
    description:
      'Ten seconds passed with no mark: the bar goes back to ×0 and the status line says the combo ended.',
    sample: <span className="text-sm font-semibold">Combo ×0</span>,
  },
]

/**
 * The key of the combo page's states: each look held still beside its name. The page above is the real thing.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <ComboKey />
 * ```
 */
export function ComboKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the gems and the combo, held still and named."
      states={NAMED_STATES}
    />
  )
}
