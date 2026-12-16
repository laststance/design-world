import type { ReactElement, ReactNode } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { PRODUCT_DESTINATIONS } from './bar-content.ts'
import {
  PANEL_FACE_CLASS,
  PINNED_DESTINATION_CLASS,
  PINNED_FOCUS_CLASS,
  PINNED_GROUND_CLASS,
  PINNED_OPEN_CLASS,
  PINNED_PRESS_CLASS,
} from './class-names.ts'

/** What {@link SampleItem} draws. */
interface SampleItemProps {
  /** The classes that hold one state on: a hover, a ring, a press, an open panel. */
  readonly pinned?: string
  /** The words of the item. */
  readonly children: ReactNode
}

/**
 * An item of the bar, pinned in one state for the key: the same face as a real one, with the state held on by plain
 * classes instead of by the pointer, the keyboard or a press.
 *
 * @param props - The classes that hold the state, and the item's words.
 * @returns The sample item.
 *
 * @example
 * ```tsx
 * <SampleItem pinned={PINNED_FOCUS_CLASS}>Pricing</SampleItem>
 * ```
 */
function SampleItem({ pinned = '', children }: SampleItemProps): ReactElement {
  return (
    <span
      className={`inline-flex h-10 min-w-11 items-center justify-center rounded-lg px-3 text-sm font-medium text-neutral-200 ${pinned}`}
    >
      {children}
    </span>
  )
}

/**
 * The trigger's chevron turned up, as the open dropdown draws it: the same stroke as the real one, held still.
 *
 * @returns The chevron.
 *
 * @example
 * ```tsx
 * <SampleItem pinned={PINNED_OPEN_CLASS}>Product<ChevronUp /></SampleItem>
 * ```
 */
function ChevronUp(): ReactElement {
  return (
    <svg
      className="ml-1 size-4 shrink-0 rotate-180 fill-none stroke-current stroke-2"
      viewBox="0 0 24 24"
    >
      <path d="m7 10 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * The open dropdown's panel, held still under its bar for the key: the panel's own face (the bar's material one step
 * denser), with its first two destinations, the first lit as a hovered row.
 *
 * @returns The sample panel.
 *
 * @example
 * ```tsx
 * <SampleBar ground="scrolled" below={<SamplePanel />}>...</SampleBar>
 * ```
 */
function SamplePanel(): ReactElement {
  return (
    <span className={`relative mt-2 block max-w-80 ${PANEL_FACE_CLASS}`}>
      {/* The first two destinations, the first held as hovered */}
      {PRODUCT_DESTINATIONS.slice(0, 2).map((destination, index) => (
        <span
          className={`grid gap-0.5 rounded-[7px] px-3 py-2 ${index === 0 ? PINNED_DESTINATION_CLASS : ''}`}
          key={destination.id}
        >
          <span className="text-sm font-medium text-neutral-50">
            {destination.title}
          </span>
          <span className="text-sm text-neutral-300">{destination.text}</span>
        </span>
      ))}
    </span>
  )
}

/** What {@link SampleBar} draws. */
interface SampleBarProps {
  /** The classes of the bar's ground in the state: a key of {@link PINNED_GROUND_CLASS}. */
  readonly ground: keyof typeof PINNED_GROUND_CLASS
  /** The items on the bar. */
  readonly children: ReactNode
  /** What hangs under the bar over the same picture: the open dropdown's panel. None by default. */
  readonly below?: ReactNode
}

/**
 * A small bar pinned over a bright strip of a picture, for the key: the ground's blur and its tint are real, so the
 * sample shows what the bar does to what lies under it.
 *
 * @param props - Which ground it has and what stands on it.
 * @returns The sample bar over its strip.
 *
 * @example
 * ```tsx
 * <SampleBar ground="scrolled"><SampleItem>Pricing</SampleItem></SampleBar>
 * ```
 */
function SampleBar({
  ground,
  children,
  below = null,
}: SampleBarProps): ReactElement {
  return (
    <span className="relative block overflow-hidden rounded-3xl bg-gradient-to-br from-amber-200 via-rose-300 to-indigo-400 p-2">
      <span className="absolute -top-6 left-6 size-24 rounded-full bg-white/70" />
      <span
        className={`relative flex items-center gap-1 rounded-[14px] border px-1 py-1 backdrop-blur-xl ${PINNED_GROUND_CLASS[ground]}`}
      >
        {children}
      </span>
      {below}
    </span>
  )
}

/** The states of the bar and its dropdown, named. The page above is the real thing; here each state is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'top',
    name: 'Bar at the top of the page',
    description:
      'See-through and light: the page shows faintly through it and the edge is a quiet line.',
    sample: (
      <SampleBar ground="top">
        <SampleItem>Product</SampleItem>
        <SampleItem>Pricing</SampleItem>
      </SampleBar>
    ),
  },
  {
    id: 'scrolled',
    name: 'Content under the bar',
    description:
      'Once the page has scrolled the ground is denser and its edge brighter, so that words over a bright picture stay readable.',
    sample: (
      <SampleBar ground="scrolled">
        <SampleItem>Product</SampleItem>
        <SampleItem>Pricing</SampleItem>
      </SampleBar>
    ),
  },
  {
    id: 'hover',
    name: 'Item, hover',
    description:
      'A mouse over an item lightens it. A touch screen has no hover.',
    sample: (
      <SampleBar ground="scrolled">
        <SampleItem pinned="bg-white/10 text-white">Pricing</SampleItem>
      </SampleBar>
    ),
  },
  {
    id: 'focus',
    name: 'Item, focus',
    description: 'The keyboard is on the item: a white ring stands 2px off it.',
    sample: (
      <SampleBar ground="scrolled">
        <SampleItem pinned={PINNED_FOCUS_CLASS}>Pricing</SampleItem>
      </SampleBar>
    ),
  },
  {
    id: 'press',
    name: 'Item, press',
    description:
      'A pressed item darkens and its words give a little, so a press differs from a hover.',
    sample: (
      <SampleBar ground="scrolled">
        <SampleItem pinned={PINNED_PRESS_CLASS}>Pricing</SampleItem>
      </SampleBar>
    ),
  },
  {
    id: 'open',
    name: 'Dropdown open',
    description:
      'The trigger keeps its lighter ground while its panel is open, and its chevron points up. The panel is the same material, one step denser.',
    sample: (
      <SampleBar below={<SamplePanel />} ground="scrolled">
        <SampleItem pinned={PINNED_OPEN_CLASS}>
          Product
          <ChevronUp />
        </SampleItem>
        <SampleItem>Pricing</SampleItem>
      </SampleBar>
    ),
  },
]

/** The key's line while the bar holds its links in a row, Product's dropdown among them. */
const WIDE_BAR_INTRO =
  'The bar and the page above are the real thing. Scroll the page under the bar, point at Product or press it. Each look below is held still beside its name.'

/**
 * The key's line while the bar has folded its links into Menu: it sends the reader to the controls that bar shows, and
 * says that the looks below are those of a wider bar (#1026).
 */
const FOLDED_BAR_INTRO =
  'The bar and the page above are the real thing. Scroll the page under the bar, or press Menu for its links. Each look below is held still beside its name, as a wider bar draws it with its links in a row.'

/** What {@link StateKey} draws. */
interface StateKeyProps {
  /** Whether the bar above has folded its links into Menu, as it does where it is narrower than 46rem. */
  readonly isBarFolded: boolean
}

/**
 * The key of the bar's states, drawn under the article: each look held still beside its name and one sentence. Its line
 * names the controls that the bar above shows at the reader's width: Product where the links stand in a row, Menu where
 * the bar has folded them.
 *
 * The specimen renders it at the end of its page, and tells it whether its bar is folded.
 *
 * @param props - Whether the bar above is folded.
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey isBarFolded={false} />
 * ```
 */
export function StateKey({ isBarFolded }: StateKeyProps): ReactElement {
  return (
    <div className="mx-auto mt-16 w-full max-w-5xl px-4">
      <StateKeyList
        intro={isBarFolded ? FOLDED_BAR_INTRO : WIDE_BAR_INTRO}
        states={NAMED_STATES}
      />
    </div>
  )
}
