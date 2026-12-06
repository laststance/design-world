import { Popover } from '@base-ui/react/popover'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { useId } from 'react'
import type { ReactElement, ReactNode } from 'react'

import {
  CHOICE_CLASS,
  CHOICE_GRID_CLASS,
  GROUP_HEADING_CLASS,
  POPUP_CLASS,
} from './filter-class-names.ts'
import { CATEGORIES, PERIOD_LABELS, PERIODS } from './filter-model.ts'
import type { CategoryChoice, FilterState, PeriodId } from './filter-model.ts'
import { CategoryDot } from './FilterParts.tsx'

/** What {@link PeriodChoices} draws. */
interface PeriodChoicesProps {
  /** The period in force. */
  readonly value: PeriodId
  /** Called when the reader picks another. */
  readonly onChange: (period: PeriodId) => void
}

/** What {@link CategoryChoices} draws. */
interface CategoryChoicesProps {
  /** The category in force. */
  readonly value: CategoryChoice
  /** Called when the reader picks another. */
  readonly onChange: (category: CategoryChoice) => void
}

/**
 * Tells whether a value names one of the periods.
 *
 * @param value - A value a radio group reports.
 * @returns The period it names, or `undefined`.
 */
function periodOf(value: unknown): PeriodId | undefined {
  return PERIODS.find((period) => period === value)
}

/**
 * The periods as one radio group in a popup: All, This week, This month, This year and Last 30 days, two to a row, with
 * the one in force marked by a border and a lighter fill. The arrow keys move between them and a Tab stops once.
 *
 * The filter-chips popover and the view menu draw it.
 *
 * @param props - The period in force and the change handler.
 * @returns The group, with its heading.
 *
 * @example
 * ```tsx
 * <PeriodChoices onChange={setPeriod} value="month" />
 * ```
 */
function PeriodChoices({ value, onChange }: PeriodChoicesProps): ReactElement {
  const headingId = useId()
  return (
    <div className="flex flex-col gap-2">
      <p className={GROUP_HEADING_CLASS} id={headingId}>
        Completed
      </p>
      <RadioGroup
        aria-labelledby={headingId}
        className={CHOICE_GRID_CLASS}
        onValueChange={(next) => {
          const period = periodOf(next)
          // A value that is no period is ignored
          if (period !== undefined) {
            onChange(period)
          }
        }}
        value={value}
      >
        {PERIODS.map((period) => (
          <Radio.Root className={CHOICE_CLASS} key={period} value={period}>
            {PERIOD_LABELS[period]}
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  )
}

/**
 * The categories as one radio group in a popup: All categories and the four categories, each with its dot and its name, two
 * to a row as the periods are, so that the popup with its title, both groups and its Done button is 460 to 500 px high
 * and needs no scroll in a window 720 px high (stacked, the group made it 548 to 588 px in the 510 px the window leaves,
 * and the scroll cut the Done button).
 *
 * The filter-chips popover and the view menu draw it.
 *
 * @param props - The category in force and the change handler.
 * @returns The group, with its heading.
 *
 * @example
 * ```tsx
 * <CategoryChoices onChange={setCategory} value="all" />
 * ```
 */
function CategoryChoices({
  value,
  onChange,
}: CategoryChoicesProps): ReactElement {
  const headingId = useId()
  return (
    <div className="flex flex-col gap-2">
      <p className={GROUP_HEADING_CLASS} id={headingId}>
        Category
      </p>
      <RadioGroup
        aria-labelledby={headingId}
        className={CHOICE_GRID_CLASS}
        onValueChange={(next) => {
          const choice = CATEGORIES.find((category) => category.id === next)
          onChange(choice?.id ?? 'all')
        }}
        value={value}
      >
        <Radio.Root className={CHOICE_CLASS} value="all">
          All categories
        </Radio.Root>
        {CATEGORIES.map((category) => (
          <Radio.Root
            className={CHOICE_CLASS}
            key={category.id}
            value={category.id}
          >
            <CategoryDot category={category.id} />
            {category.label}
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  )
}

/** What {@link FilterPopup} draws. */
interface FilterPopupProps {
  /** The popup's title. */
  readonly title: string
  /** The period and the category in force. */
  readonly state: FilterState
  /** Puts a period in force. */
  readonly setPeriod: (period: PeriodId) => void
  /** Puts a category in force. */
  readonly setCategory: (category: CategoryChoice) => void
  /** What stands under the choices: the Done button, and whatever else the variant adds. */
  readonly children: ReactNode
}

/**
 * The popup of a filter popover: a panel under its button with a title, the period choices, the category choices and the
 * variant's own footer. It never outgrows the window, and it is an overlay of the specimen, so that the first Escape closes
 * it and the next one leaves the specimen.
 *
 * The filter-chips popover and the view menu draw it inside their own Popover root.
 *
 * @param props - The title, the filters in force, the two change handlers and the footer.
 * @returns The portal that holds the popup.
 *
 * @example
 * ```tsx
 * <FilterPopup setCategory={setCategory} setPeriod={setPeriod} state={state} title="View"><Popover.Close>Done</Popover.Close></FilterPopup>
 * ```
 */
export function FilterPopup({
  title,
  state,
  setPeriod,
  setCategory,
  children,
}: FilterPopupProps): ReactElement {
  return (
    <Popover.Portal>
      <Popover.Positioner align="start" sideOffset={6}>
        <Popover.Popup className={POPUP_CLASS} data-specimen-overlay="">
          <Popover.Title className="text-sm font-semibold text-neutral-50">
            {title}
          </Popover.Title>
          <PeriodChoices onChange={setPeriod} value={state.period} />
          <CategoryChoices onChange={setCategory} value={state.category} />
          {children}
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  )
}
