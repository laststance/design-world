import type { ReactElement } from 'react'

import {
  BUTTON_CLASS,
  CHIP_CLASS,
  CHIP_ROW_CLASS,
  DEMO_BOX_CLASS,
} from './class-names.ts'
import { FILTER_CHIPS } from './feed-model.ts'
import type { FeedFilter } from './feed-model.ts'

/** What {@link FilterChips} draws. */
interface FilterChipsProps {
  /** The chip that is on. */
  readonly filter: FeedFilter
  /** Called with the chip's filter when a chip is pressed. */
  readonly onFilter: (filter: FeedFilter) => void
}

/**
 * The filter chips: All, Mentions and Files, in a group that has a name. Each chip is a button that says whether it is
 * on (`aria-pressed`), and the one that is on is solid white, so the state is a fill and not only a colour.
 *
 * @param props - The chip that is on and the handler.
 * @returns The group of chips.
 *
 * @example
 * ```tsx
 * <FilterChips filter="all" onFilter={(filter) => dispatch({ type: 'filter', filter })} />
 * ```
 */
export function FilterChips({
  filter,
  onFilter,
}: FilterChipsProps): ReactElement {
  return (
    <div aria-label="Filter events" className={CHIP_ROW_CLASS} role="group">
      {FILTER_CHIPS.map((chip) => (
        <button
          aria-pressed={chip.id === filter}
          className={CHIP_CLASS}
          key={chip.id}
          onClick={() => {
            onFilter(chip.id)
          }}
          type="button"
        >
          {chip.label}
        </button>
      ))}
    </div>
  )
}

/** What {@link DemoControls} draws. */
interface DemoControlsProps {
  /** Whether a load is on its way: Reload and the new items wait for it. */
  readonly isLoading: boolean
  /** Whether new events already wait behind the banner. */
  readonly hasIncoming: boolean
  /** Whether the next load will fail. */
  readonly willFail: boolean
  /** Called when Reload is pressed. */
  readonly onReload: () => void
  /** Called when the failure switch is pressed. */
  readonly onToggleFailure: () => void
  /** Called when Simulate new items is pressed. */
  readonly onArrive: () => void
}

/**
 * The demo controls: three buttons that make the feed's states happen on request, because a real feed gets them from the
 * network. They are no part of the pattern, and the box says so.
 *
 * @param props - What the buttons wait for, and their handlers.
 * @returns The box of controls.
 *
 * @example
 * ```tsx
 * <DemoControls hasIncoming={false} isLoading={false} onArrive={arrive} onReload={reload} onToggleFailure={toggle} willFail={false} />
 * ```
 */
export function DemoControls({
  isLoading,
  hasIncoming,
  willFail,
  onReload,
  onToggleFailure,
  onArrive,
}: DemoControlsProps): ReactElement {
  return (
    <div className={DEMO_BOX_CLASS}>
      <p className="text-xs text-neutral-300">
        Demo controls: they stand in for the network, and are no part of the
        pattern.
      </p>
      <div className="flex flex-wrap gap-2 max-[30rem]:[&>*]:grow">
        <button
          aria-disabled={isLoading}
          className={BUTTON_CLASS}
          onClick={onReload}
          type="button"
        >
          Reload feed
        </button>
        <button
          aria-pressed={willFail}
          className={BUTTON_CLASS}
          onClick={onToggleFailure}
          type="button"
        >
          Make the next load fail
        </button>
        <button
          aria-disabled={isLoading || hasIncoming}
          className={BUTTON_CLASS}
          onClick={onArrive}
          type="button"
        >
          Simulate 2 new items
        </button>
      </div>
    </div>
  )
}
