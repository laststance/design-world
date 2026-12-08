import type { ReactElement, ReactNode } from 'react'

import {
  ChevronDownIcon,
  NextLevelIcon,
  PreviousLevelIcon,
} from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BADGE_CLASS,
  CATEGORY_DOT_CLASS,
  CHOICE_CLASS,
  CLEAR_CLASS,
  COUNT_CLASS,
  DOT_SHAPE_CLASS,
  EMPTY_CLASS,
} from './filter-class-names.ts'

/** The sentence under the States heading of the five applied-filters variants. */
export const FILTER_STATES_INTRO =
  'Every state of the filters, held still and named. Use the filters above to see each one as it happens.'

/** A labelled control in a sample: it may wrap inside the narrow column the key gives it. */
const SAMPLE_LABELLED_CLASS =
  'inline-flex min-h-11 max-w-full flex-wrap items-center gap-2 rounded-md border border-white/20 bg-neutral-950 px-3 py-1 text-sm text-neutral-300'

/** A chip in a sample: it may wrap inside the narrow column the key gives it. */
const SAMPLE_CHIP_CLASS =
  'inline-flex min-h-9 max-w-full flex-wrap items-center gap-1 rounded-md border border-white/25 bg-neutral-800 py-1 pl-3 text-sm text-neutral-50'

/** The stepper in a sample: it may wrap inside the narrow column the key gives it. */
const SAMPLE_STEPPER_CLASS =
  'inline-flex min-h-11 max-w-full flex-wrap items-center rounded-md border border-white/20 bg-neutral-950'

/** What {@link Pill} draws. */
interface PillProps {
  /** The classes that carry the state. */
  readonly look: string
  /** The words in the pill. */
  readonly children: ReactNode
}

/**
 * A pill-shaped control pinned in one state, for the state key.
 *
 * @param props - The classes of the state and the words.
 * @returns The sample.
 */
function Pill({ look, children }: PillProps): ReactElement {
  return (
    <span
      className={`inline-flex min-h-11 max-w-full flex-wrap items-center rounded-md border px-3 py-1 text-sm font-medium text-neutral-50 ${look}`}
    >
      {children}
    </span>
  )
}

/** What {@link Dot} draws. */
interface DotProps {
  /** The category whose colour the dot takes. */
  readonly category: keyof typeof CATEGORY_DOT_CLASS
}

/**
 * A category's dot, for a sample.
 *
 * @param props - The category.
 * @returns The dot.
 */
function Dot({ category }: DotProps): ReactElement {
  return (
    <span className={`${DOT_SHAPE_CLASS} ${CATEGORY_DOT_CLASS[category]}`} />
  )
}

/** The states every variant has: the count, the focus, the filter that is in force, Clear and the list with no match. */
const SHARED_STATES: readonly NamedState[] = [
  {
    id: 'count',
    name: 'Count of wins',
    description:
      'A pill in the heading says how many jobs match. It is a live line, so a screen reader hears each change, and it is a number, never a percentage or a goal.',
    sample: <span className={COUNT_CLASS}>3 wins</span>,
  },
  {
    id: 'control-focus',
    name: 'Control focus',
    description:
      'The keyboard is on a control: a white outline stands off it, and every control is 44 px tall.',
    sample: (
      <Pill look="border-white/20 outline-2 outline-offset-2 outline-white">
        This month
      </Pill>
    ),
  },
  {
    id: 'clear-shown',
    name: 'Clear while a filter is in force',
    description:
      'A text button takes every filter away. It appears only while a filter is in force, so that it is never a button that does nothing.',
    sample: <span className={CLEAR_CLASS}>Clear</span>,
  },
  {
    id: 'no-match',
    name: 'No match',
    description:
      'A view that matches nothing leaves a dashed box that says so and offers the way out, where the list was.',
    sample: (
      <div className={EMPTY_CLASS}>
        <p>Nothing was finished in this view.</p>
        <span className={CLEAR_CLASS}>Clear filters</span>
      </div>
    ),
  },
]

/** The states of the preset bar: the presets, the More button and the shared ones. */
export const PRESET_BAR_STATES: readonly NamedState[] = [
  {
    id: 'preset-rest',
    name: 'Preset at rest',
    description:
      'A period of the bar is one press away; an unchosen one is plain text in a pill that lightens under the pointer.',
    sample: <Pill look="border-transparent text-neutral-300">This week</Pill>,
  },
  {
    id: 'preset-chosen',
    name: 'Preset in force',
    description:
      'The chosen period is filled, so that it is known by more than its colour; the bar always has one of the three chosen unless a deeper period is.',
    sample: (
      <Pill look="border-transparent bg-white text-neutral-950">
        This month
      </Pill>
    ),
  },
  {
    id: 'more-deeper',
    name: 'More with a deeper period',
    description:
      'A period from the More menu (This year, Last 30 days) puts its own name on the button, and the three presets have none chosen.',
    sample: (
      <Pill look="border-white/20 bg-neutral-950 gap-1.5">
        This year <ChevronDownIcon />
      </Pill>
    ),
  },
  {
    id: 'category-select',
    name: 'Category select',
    description:
      "A select with All categories and four categories; it keeps the browser's own list, keyboard and touch behaviour.",
    sample: (
      <Pill look="border-white/20 bg-neutral-950 gap-1.5">
        Garden <ChevronDownIcon />
      </Pill>
    ),
  },
  ...SHARED_STATES,
]

/** The states of the two selects: the labelled control and the shared ones. */
export const DUAL_SELECTS_STATES: readonly NamedState[] = [
  {
    id: 'labelled-rest',
    name: 'Labelled control',
    description:
      'Each control writes its own name, Period or Category, in the control, and keeps its value in sight.',
    sample: (
      <span className={SAMPLE_LABELLED_CLASS}>
        Period <strong className="text-neutral-50">This month</strong>
        <ChevronDownIcon />
      </span>
    ),
  },
  {
    id: 'labelled-category',
    name: 'Category with its dot',
    description:
      'The category is named in words, and the rows of the list carry its dot beside the name.',
    sample: (
      <span className={SAMPLE_LABELLED_CLASS}>
        Category <Dot category="garden" />
        <strong className="text-neutral-50">Garden</strong>
        <ChevronDownIcon />
      </span>
    ),
  },
  ...SHARED_STATES,
]

/** The states of the filter chips: the Filter button, the chips and the shared ones. */
export const FILTER_CHIPS_STATES: readonly NamedState[] = [
  {
    id: 'filter-button',
    name: 'Filter button with a count',
    description:
      'One button opens the popover. A badge on it counts the filters in force, and its name says the count in words.',
    sample: (
      <Pill look="border-white/20 bg-neutral-950">
        Filter <span className={`${BADGE_CLASS} ml-2`}>2</span>
      </Pill>
    ),
  },
  {
    id: 'popover-choice',
    name: 'Choice in the popover',
    description:
      'The popover holds the periods and the categories as radio choices; the one in force has a border and a lighter fill.',
    sample: (
      <span className={`${CHOICE_CLASS} border-white/60 bg-white/10`}>
        This month
      </span>
    ),
  },
  {
    id: 'chip',
    name: 'Applied chip',
    description:
      'A filter in force stays in sight as a chip with a cross; the cross is named by what it removes, such as Remove filter: Garden, and has a 44 px target.',
    sample: (
      <span className={SAMPLE_CHIP_CLASS}>
        <Dot category="garden" />
        Garden
        <span className="px-3">✕</span>
      </span>
    ),
  },
  {
    id: 'chip-period',
    name: 'Period chip',
    description:
      'The period reads as a sentence, Completed: This month. A period of All has no chip, since a chip stands only for something the reader chose.',
    sample: (
      <span className={SAMPLE_CHIP_CLASS}>
        Completed: This month
        <span className="px-3">✕</span>
      </span>
    ),
  },
  ...SHARED_STATES,
]

/** The states of the single view menu: the View button, the menu's count and the shared ones. */
export const VIEW_MENU_STATES: readonly NamedState[] = [
  {
    id: 'view-button',
    name: 'View button',
    description:
      'One button says in words what is in force, View: This month · Garden, and nothing else stands in the header.',
    sample: (
      <Pill look="border-white/20 bg-neutral-950 gap-1.5">
        <span className="text-neutral-300">View:</span>This month · Garden
        <ChevronDownIcon />
      </Pill>
    ),
  },
  {
    id: 'view-count',
    name: 'Count inside the menu',
    description:
      'The menu says how many wins match before it closes, so that a choice can be judged without leaving it.',
    sample: <p className="text-sm text-neutral-300">3 wins match</p>,
  },
  {
    id: 'show-all',
    name: 'Show all',
    description:
      'A button in the menu, and in the empty box, takes every filter away in one press.',
    sample: <span className={CLEAR_CLASS}>Show all</span>,
  },
  ...SHARED_STATES,
]

/** The states of the period navigator: the stepper, the span choice and the shared ones. */
export const PERIOD_NAVIGATOR_STATES: readonly NamedState[] = [
  {
    id: 'stepper',
    name: 'Stepper',
    description:
      'Two arrows step to the week or month before or after the one named between them; their names say Previous month or Previous week.',
    sample: (
      <span className={SAMPLE_STEPPER_CLASS}>
        <span className="inline-flex px-3">
          <PreviousLevelIcon />
        </span>
        <span className="text-sm font-medium text-neutral-50">
          December 2026
        </span>
        <span className="inline-flex px-3">
          <NextLevelIcon />
        </span>
      </span>
    ),
  },
  {
    id: 'span-chosen',
    name: 'Week or Month',
    description:
      'The step is a week or a month; changing it keeps the day the view is anchored on, and a week runs from Monday to Sunday.',
    sample: (
      <Pill look="border-transparent bg-white text-neutral-950">Month</Pill>
    ),
  },
  {
    id: 'today-reset',
    name: 'Today and Reset',
    description:
      'Today returns to the week or month that holds today, and Reset returns to the starting look: this month, one category.',
    sample: <Pill look="border-white/20 bg-neutral-950">Today</Pill>,
  },
  ...SHARED_STATES,
]
