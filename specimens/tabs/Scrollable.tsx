import { useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  KEY_CLASS,
  KEY_ROW_CLASS,
  NOTE_CLASS,
  PAGE_CLASS,
  SECTION_CLASS,
  SECTION_TITLE_CLASS,
} from './class-names.ts'
import { ScrollingTabs } from './ScrollingTabs.tsx'
import { StateKey } from './StateKey.tsx'
import { ACCOUNT_TABS, HARBOUR_TABS, RANGE_TABS } from './tabs-model.ts'

/** How an arrow key treats the tab it reaches: it chooses it at once, or only moves the focus there. */
type Activation = 'focus' | 'press'

/** The two choices of how a tab is chosen, as the setting row shows them. */
const ACTIVATION_CHOICES = [
  { value: 'focus', label: 'On arrow' },
  { value: 'press', label: 'On Enter or Space' },
] as const

/**
 * Tabs, Scrollable: a tab list that does not fit its window scrolls sideways and keeps the focused tab in view. The
 * arrow keys, Home and End move between the tabs, a disabled one included; Enter or Space chooses a tab when the
 * reader sets the arrows to move only. The page shows the three forms: the row that scrolls, a column, and a centred
 * row of three.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `tabs--scrollable`. The state a
 * specimen starts in makes no difference to a set of tabs, so it takes no props.
 *
 * @returns The page with the three tab sets and their key of states.
 *
 * @example
 * ```tsx
 * <Scrollable />
 * ```
 */
export default function Scrollable(): ReactElement {
  const [activation, setActivation] = useState<Activation>('focus')
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-neutral-50">
            Scrollable tabs
          </h1>
          <p data-specimen-intro className={NOTE_CLASS}>
            Tabs switch between panels of one page. When the list is longer than
            its window it scrolls, and the tab that has focus is always brought
            wholly into view.
          </p>
        </header>
        <section aria-labelledby="row-heading" className={SECTION_CLASS}>
          <h2 className={SECTION_TITLE_CLASS} id="row-heading">
            A row that scrolls sideways
          </h2>
          <p className={NOTE_CLASS}>
            Ten tabs, one of them disabled. Narrow the window and the row
            scrolls; an amber fade shows which edge has more tabs.
          </p>
          <RadioRow
            choices={ACTIVATION_CHOICES}
            label="A tab is chosen"
            onChange={setActivation}
            value={activation}
          />
          <ScrollingTabs
            label="Harbour sections"
            shouldActivateOnFocus={activation === 'focus'}
            tabs={HARBOUR_TABS}
          />
          <p className={KEY_ROW_CLASS}>
            <span>
              <kbd className={KEY_CLASS}>Left</kbd>{' '}
              <kbd className={KEY_CLASS}>Right</kbd> move
            </span>
            <span>
              <kbd className={KEY_CLASS}>Home</kbd>{' '}
              <kbd className={KEY_CLASS}>End</kbd> jump to the ends
            </span>
            <span>
              <kbd className={KEY_CLASS}>Tab</kbd> leaves for the panel
            </span>
          </p>
        </section>
        <section aria-labelledby="column-heading" className={SECTION_CLASS}>
          <h2 className={SECTION_TITLE_CLASS} id="column-heading">
            A column
          </h2>
          <p className={NOTE_CLASS}>
            The tabs stand one above the other and Up and Down move between
            them. The column scrolls when it is taller than its space.
          </p>
          <ScrollingTabs
            label="Account sections"
            orientation="vertical"
            tabs={ACCOUNT_TABS}
          />
        </section>
        <section aria-labelledby="centred-heading" className={SECTION_CLASS}>
          <h2 className={SECTION_TITLE_CLASS} id="centred-heading">
            A centred row
          </h2>
          <p className={NOTE_CLASS}>
            Three tabs that fit stand in the middle. The row would start at the
            left and scroll if they did not fit.
          </p>
          <ScrollingTabs isCentred label="Tide range" tabs={RANGE_TABS} />
        </section>
        <StateKey />
      </div>
    </AppScreen>
  )
}
