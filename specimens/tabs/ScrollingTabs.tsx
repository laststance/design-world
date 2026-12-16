import { Tabs } from '@base-ui/react/tabs'
import type { FocusEvent, ReactElement } from 'react'

import { FOOT_FADE_HEIGHT_PX } from '../shared/foot-fade-class-names.ts'

import {
  CENTRED_LIST_CLASS,
  HORIZONTAL_LIST_CLASS,
  HORIZONTAL_ROOT_CLASS,
  PANEL_CLASS,
  PANEL_TITLE_CLASS,
  SCROLL_HINT_STYLE,
  TAB_CLASS,
  VERTICAL_LIST_CLASS,
  VERTICAL_ROOT_CLASS,
} from './class-names.ts'
import { offsetToReveal } from './tabs-model.ts'
import type { TabItem } from './tabs-model.ts'

/** What {@link ScrollingTabs} draws. */
interface ScrollingTabsProps {
  /** The name of the list, which a screen reader says when it reaches it. */
  readonly label: string
  /** The tabs, in order; each has a panel. */
  readonly tabs: readonly TabItem[]
  /** Whether the tabs stand in a row (the arrow keys are Left and Right) or in a column (Up and Down). */
  readonly orientation?: 'horizontal' | 'vertical'
  /** Whether a row of tabs that fits is centred; a row that does not fit starts at the left and scrolls either way. */
  readonly isCentred?: boolean
  /** Whether an arrow key also chooses the tab it reaches; otherwise Enter or Space chooses it. */
  readonly shouldActivateOnFocus?: boolean
}

/**
 * A set of tabs whose list scrolls when its tabs do not fit, and keeps the focused tab in view. It is a Base UI tab
 * set: the arrow keys, Home and End move between the tabs (a disabled one is reached and says it is unavailable), and a Tab key press leaves the list
 * for the panel. The list is one Tab stop, its chosen tab: the box that scrolls is none of its own (`DESIGN.md`, "A box
 * of a specimen that scrolls is no Tab stop of its own").
 *
 * The scrollable tabs page draws one for each of its forms: the row that scrolls sideways, the column and the
 * centred row.
 *
 * @param props - The list's name, the tabs and the form.
 * @returns The tab set.
 *
 * @example
 * ```tsx
 * <ScrollingTabs label="Harbour sections" tabs={HARBOUR_TABS} shouldActivateOnFocus />
 * ```
 */
export function ScrollingTabs({
  label,
  tabs,
  orientation = 'horizontal',
  isCentred = false,
  shouldActivateOnFocus = true,
}: ScrollingTabsProps): ReactElement {
  const isVertical = orientation === 'vertical'
  // The first tab that can be chosen is the one that starts chosen
  const firstChoosable = tabs.find((tab) => tab.isDisabled !== true)
  return (
    <Tabs.Root
      className={isVertical ? VERTICAL_ROOT_CLASS : HORIZONTAL_ROOT_CLASS}
      defaultValue={firstChoosable?.value}
      orientation={orientation}
    >
      <Tabs.List
        activateOnFocus={shouldActivateOnFocus}
        aria-label={label}
        className={`${isVertical ? VERTICAL_LIST_CLASS : HORIZONTAL_LIST_CLASS} ${isCentred ? CENTRED_LIST_CLASS : ''}`}
        onFocus={(event) => {
          revealFocusedTab(event, isVertical)
        }}
        style={isVertical ? undefined : SCROLL_HINT_STYLE}
        // The list scrolls, and Firefox makes a box that scrolls a Tab stop of its own before the first tab: the list
        // takes one stop, its chosen tab, and the focused tab still scrolls into view (#1097)
        tabIndex={-1}
      >
        {tabs.map((tab) => (
          <Tabs.Tab
            className={TAB_CLASS}
            disabled={tab.isDisabled}
            key={tab.value}
            value={tab.value}
          >
            {tab.label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {tabs.map((tab) => (
        <Tabs.Panel className={PANEL_CLASS} key={tab.value} value={tab.value}>
          <h3 className={PANEL_TITLE_CLASS}>{tab.label}</h3>
          <p>{tab.text}</p>
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  )
}

/**
 * Scrolls a tab list just far enough to show the tab that took focus whole.
 *
 * The browser scrolls a focused tab into view by itself, but only until part of it shows; the list calls this on every
 * focus that lands in it, so the tab is never left half under the edge.
 *
 * @param event - The focus event the list received; its target is the tab or the list.
 * @param isVertical - Whether the list scrolls up and down instead of sideways.
 * @returns Nothing: the list is scrolled.
 */
function revealFocusedTab(
  event: FocusEvent<HTMLElement>,
  isVertical: boolean,
): void {
  const list = event.currentTarget
  const tab = event.target.closest('[role="tab"]')
  // A focus that landed on the list itself or on something that is no tab changes nothing
  if (tab === null) {
    return
  }
  const listBox = list.getBoundingClientRect()
  const tabBox = tab.getBoundingClientRect()
  // A column scrolls up and down, a row sideways
  if (isVertical) {
    // A tab the keys reach stands clear of the fade at the column's foot; a pressed one does not scroll under the pointer
    const footRoom = tab.matches(':focus-visible') ? FOOT_FADE_HEIGHT_PX : 0
    list.scrollTop = offsetToReveal(
      { start: listBox.top, end: listBox.bottom - footRoom },
      { start: tabBox.top, end: tabBox.bottom },
      list.scrollTop,
    )
    return
  }
  list.scrollLeft = offsetToReveal(
    { start: listBox.left, end: listBox.right },
    { start: tabBox.left, end: tabBox.right },
    list.scrollLeft,
  )
}
