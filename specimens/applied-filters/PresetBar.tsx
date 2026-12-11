import { Menu } from '@base-ui/react/menu'
import { useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocus } from '../shared/hand-focus.ts'
import {
  MENU_GROUP_LABEL_CLASS,
  MENU_ITEM_CLASS,
  MENU_MARK_CLASS,
  MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  BUTTON_CLASS,
  PRESET_CHOICES_CLASS,
  TOOLBAR_CLASS,
} from './filter-class-names.ts'
import { PERIOD_LABELS } from './filter-model.ts'
import type { PeriodId } from './filter-model.ts'
import { PRESET_BAR_STATES } from './filter-states.tsx'
import {
  CategorySelect,
  ClearFilters,
  DonePanel,
  FilterPage,
  useFilters,
} from './FilterParts.tsx'

/** The three periods that stand in the bar itself. */
const PRESETS: readonly { readonly value: PeriodId; readonly label: string }[] =
  [
    { value: 'all', label: PERIOD_LABELS.all },
    { value: 'week', label: PERIOD_LABELS.week },
    { value: 'month', label: PERIOD_LABELS.month },
  ]

/** The deeper periods, behind the More menu. */
const MORE_PERIODS: readonly PeriodId[] = ['year', 'last30']

/**
 * Applied filters, Preset bar: the periods asked most often, All, This week and This month, stand in the bar as one choice
 * each, so that a common question costs one press. The deeper ones (This year, Last 30 days) sit in a More menu whose
 * button takes the chosen period's name while one is in force. A category select stands beside them, and Clear appears only
 * while a filter is in force: it goes with the filters it takes away, and the focus goes to the period's first choice,
 * All, which is on again. This week and This month are calendar periods, and the count of wins in the heading is a live
 * line that every change of the filters updates. A filter that matches nothing leaves a dashed box with the way out.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `applied-filters--preset-bar`. The
 * state a specimen starts in makes no difference to the list, so it takes no props.
 *
 * @returns The page with the done list, the bar and the key of states.
 *
 * @example
 * ```tsx
 * <PresetBar />
 * ```
 */
export default function PresetBar(): ReactElement {
  const { state, jobs, activeCount, setPeriod, setCategory, clear } =
    useFilters()
  const isDeeper = MORE_PERIODS.includes(state.period)
  // The element inside the main area that the menu is drawn into
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  return (
    <AppScreen>
      <div className="contents" ref={setPopupHost}>
        <FilterPage
          lead="Press a period, open More for the longer ones, and pick a category. The count above the list is read out as it changes."
          states={PRESET_BAR_STATES}
          title="Done list"
        >
          <DonePanel
            jobs={jobs}
            onClear={clear}
            toolbar={
              <div
                aria-label="Filters"
                className={TOOLBAR_CLASS}
                ref={toolbarRef}
                role="toolbar"
              >
                <div className={PRESET_CHOICES_CLASS}>
                  <RadioRow
                    choices={PRESETS}
                    isCompact
                    label="Period"
                    onChange={setPeriod}
                    value={state.period}
                  />
                </div>
                <Menu.Root>
                  <Menu.Trigger
                    aria-label={
                      isDeeper
                        ? `More periods: ${PERIOD_LABELS[state.period]}`
                        : 'More periods'
                    }
                    className={BUTTON_CLASS}
                  >
                    {isDeeper ? PERIOD_LABELS[state.period] : 'More'}
                    <ChevronDownIcon />
                  </Menu.Trigger>
                  <Menu.Portal container={popupHost}>
                    <Menu.Positioner align="start" sideOffset={6}>
                      <Menu.Popup
                        className={MENU_POPUP_CLASS}
                        data-specimen-overlay=""
                      >
                        <Menu.Group>
                          <Menu.GroupLabel className={MENU_GROUP_LABEL_CLASS}>
                            More periods
                          </Menu.GroupLabel>
                          <Menu.RadioGroup
                            onValueChange={(next) => {
                              const period = MORE_PERIODS.find(
                                (candidate) => candidate === next,
                              )
                              // A value that is no deeper period is ignored
                              if (period !== undefined) {
                                setPeriod(period)
                              }
                            }}
                            value={state.period}
                          >
                            {MORE_PERIODS.map((period) => (
                              <Menu.RadioItem
                                className={MENU_ITEM_CLASS}
                                closeOnClick
                                key={period}
                                value={period}
                              >
                                <span className={MENU_MARK_CLASS}>
                                  <Menu.RadioItemIndicator>
                                    <CheckIcon />
                                  </Menu.RadioItemIndicator>
                                </span>
                                {PERIOD_LABELS[period]}
                              </Menu.RadioItem>
                            ))}
                          </Menu.RadioGroup>
                        </Menu.Group>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
                <CategorySelect onChange={setCategory} value={state.category} />
                {activeCount > 0 ? (
                  <ClearFilters
                    onClear={() => {
                      clear()
                      // Clear goes with the filters: the focus goes to the period's first choice, All, never to the page
                      // body, with the keyboard's ring only after a key
                      handFocus(
                        toolbarRef.current?.querySelector<HTMLElement>(
                          '[role="radio"]',
                        ),
                      )
                    }}
                  />
                ) : null}
              </div>
            }
          />
        </FilterPage>
      </div>
    </AppScreen>
  )
}
