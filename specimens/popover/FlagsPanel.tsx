import { Menu } from '@base-ui/react/menu'
import { Popover } from '@base-ui/react/popover'
import { useEffect, useId, useRef, useState } from 'react'
import type { ActionDispatch, ReactElement, RefObject } from 'react'

import {
  MENU_ITEM_CLASS,
  MENU_MARK_CLASS,
  MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import { giveBackTabStops } from '../shared/portal-tab-stops.ts'
import { UiIcon } from '../shared/ui-icons.tsx'

import {
  APPLY_CLASS,
  APPLY_MORE_CLASS,
  BODY_CLASS,
  CHIP_DRAFT_CLASS,
  CHIP_RECENT_CLASS,
  CLOSE_CLASS,
  EMPTY_CLASS,
  FILTER_BUTTON_CLASS,
  FOOT_CLASS,
  FOOT_ROW_CLASS,
  HEAD_CLASS,
  NOTE_CLASS,
  OVERRIDE_BUTTON_CLASS,
  ROWS_CLASS,
  ROW_CLASS,
  ROW_NAME_CLASS,
  ROW_TEXT_CLASS,
  SCOPE_BOX_CLASS,
  SCOPE_ICON_CLASS,
  SCOPE_SELECT_CLASS,
  SEARCH_BOX_CLASS,
  SEARCH_ICON_CLASS,
  SEARCH_INPUT_CLASS,
  SEARCH_ROW_CLASS,
  SHARE_CLASS,
  SPLIT_CLASS,
  TITLE_CLASS,
} from './overrides-class-names.ts'
import {
  APPLY_MODES,
  FILTERS,
  SCOPES,
  canShare,
  countSentence,
  hasChanges,
  overrideOf,
  visibleFlags,
} from './overrides-model.ts'
import type { OverridesEvent, OverridesState } from './overrides-model.ts'

/** What {@link FlagsPanel} draws. */
interface FlagsPanelProps {
  /** What the panel shows. */
  readonly state: OverridesState
  /** Moves the panel on. */
  readonly dispatch: ActionDispatch<[event: OverridesEvent]>
  /** The element inside the page that the panel's menus are drawn into, so that no part of the page lies outside a landmark. */
  readonly host: HTMLElement | null
  /** The open popover popup element, whose Tab stops are restored once a nested menu closes (#1133). */
  readonly panelRef: RefObject<HTMLDivElement | null>
  /** The search field's ref, which the popover focuses when it opens. */
  readonly searchRef: RefObject<HTMLInputElement | null>
}

/** The chip a flag carries, by its status; a settled flag carries none. */
const CHIP_OF = {
  draft: { words: 'Draft', className: CHIP_DRAFT_CLASS },
  recent: { words: 'Recently created', className: CHIP_RECENT_CLASS },
} as const

/**
 * The body of the overrides popover: a header with its close button, a search field beside a Filter menu, the scope
 * select, one row for each flag with its status chip and its dashed override button, a live line, and a footer with
 * Share and a split Apply button. Apply and Share are `aria-disabled`, not `disabled`, so that they stay on the Tab path
 * and say why when pressed.
 *
 * {@link OverridesPopover} puts it in the popup.
 *
 * @param props - The state, the dispatcher, the host of the menus and the search field's ref.
 * @returns The panel's parts.
 *
 * @example
 * ```tsx
 * <FlagsPanel dispatch={dispatch} host={host} panelRef={panelRef} searchRef={searchRef} state={state} />
 * ```
 */
export function FlagsPanel({
  state,
  dispatch,
  host,
  panelRef,
  searchRef,
}: FlagsPanelProps): ReactElement {
  const rows = visibleFlags(state)
  const scopeId = useId()
  const reasonId = useId()
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [isApplyMenuOpen, setIsApplyMenuOpen] = useState(false)
  // Live open flags read by onOpenChangeComplete so closing one menu never restores Tab stops while the other is open
  const openMenusRef = useRef({ filter: false, apply: false })
  // Restore the popover portal's Tab stops once both nested menus have closed (#1133)
  useEffect(() => {
    // Only closed menus give the panel's Tab stops back; an open menu holds focus
    if (!isFilterOpen && !isApplyMenuOpen) {
      giveBackTabStops(panelRef.current)
    }
  }, [isFilterOpen, isApplyMenuOpen, panelRef])
  const restoreWhenMenuCloses = (isOpen: boolean): void => {
    // Give back Tab stops only when the closing menu finished and neither nested menu is currently open
    if (
      !isOpen &&
      !openMenusRef.current.filter &&
      !openMenusRef.current.apply
    ) {
      giveBackTabStops(panelRef.current)
    }
  }
  const filterWords = FILTERS.find(
    (candidate) => candidate.id === state.filter,
  )?.label
  const canApply = hasChanges(state)
  return (
    <>
      <div className={HEAD_CLASS}>
        <Popover.Title className={TITLE_CLASS}>Flag overrides</Popover.Title>
        <Popover.Close
          aria-label="Close the overrides panel"
          className={CLOSE_CLASS}
        >
          <UiIcon className="size-5" name="close" />
        </Popover.Close>
      </div>
      <div className={BODY_CLASS}>
        <div className={SEARCH_ROW_CLASS}>
          <div className={SEARCH_BOX_CLASS}>
            <UiIcon className={SEARCH_ICON_CLASS} name="search" />
            <input
              aria-label="Search flags"
              autoComplete="off"
              className={SEARCH_INPUT_CLASS}
              onChange={(event) => {
                dispatch({ type: 'search', query: event.target.value })
              }}
              placeholder="Search flags"
              ref={searchRef}
              type="search"
              value={state.query}
            />
          </div>
          <Menu.Root
            onOpenChange={(open) => {
              openMenusRef.current.filter = open
              setIsFilterOpen(open)
            }}
            onOpenChangeComplete={restoreWhenMenuCloses}
            open={isFilterOpen}
          >
            <Menu.Trigger
              aria-label={
                state.filter === 'all' ? 'Filter' : `Filter: ${filterWords}`
              }
              className={FILTER_BUTTON_CLASS}
            >
              <UiIcon name="filter" />
              Filter
            </Menu.Trigger>
            <Menu.Portal container={host}>
              <Menu.Positioner align="end" sideOffset={6}>
                <Menu.Popup
                  className={MENU_POPUP_CLASS}
                  data-specimen-overlay=""
                >
                  <Menu.RadioGroup
                    onValueChange={(next) => {
                      const filter = FILTERS.find(
                        (candidate) => candidate.id === next,
                      )
                      // A value that is no filter is ignored
                      if (filter !== undefined) {
                        dispatch({ type: 'filter', filter: filter.id })
                      }
                    }}
                    value={state.filter}
                  >
                    {FILTERS.map((filter) => (
                      <Menu.RadioItem
                        className={MENU_ITEM_CLASS}
                        closeOnClick
                        key={filter.id}
                        value={filter.id}
                      >
                        <span className={MENU_MARK_CLASS}>
                          <Menu.RadioItemIndicator>
                            <CheckIcon />
                          </Menu.RadioItemIndicator>
                        </span>
                        {filter.label}
                      </Menu.RadioItem>
                    ))}
                  </Menu.RadioGroup>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
        <div className={SCOPE_BOX_CLASS}>
          <label className="sr-only" htmlFor={scopeId}>
            Scope
          </label>
          <UiIcon className={`${SCOPE_ICON_CLASS} left-3`} name="branch" />
          <select
            className={SCOPE_SELECT_CLASS}
            id={scopeId}
            onChange={(event) => {
              const scope = SCOPES.find(
                (candidate) => candidate.id === event.target.value,
              )
              // A value that is no scope is ignored
              if (scope !== undefined) {
                dispatch({ type: 'scope', scope: scope.id })
              }
            }}
            value={state.scope}
          >
            {SCOPES.map((scope) => (
              <option key={scope.id} value={scope.id}>
                {scope.label}
              </option>
            ))}
          </select>
          <ChevronDownIcon className={`${SCOPE_ICON_CLASS} right-3`} />
        </div>
        {rows.length === 0 ? (
          <p className={EMPTY_CLASS}>No flag matches.</p>
        ) : (
          <ul aria-label="Flags" className={ROWS_CLASS}>
            {rows.map((flag) => {
              const override = overrideOf(state, flag.name)
              const chip =
                flag.status === 'settled' ? null : CHIP_OF[flag.status]
              return (
                <li className={ROW_CLASS} key={flag.name}>
                  <span className={ROW_TEXT_CLASS}>
                    <span className={ROW_NAME_CLASS}>{flag.name}</span>
                    {chip === null ? null : (
                      <span className={chip.className}>{chip.words}</span>
                    )}
                  </span>
                  <button
                    aria-label={`Override ${flag.name}`}
                    aria-pressed={override !== 'none'}
                    className={OVERRIDE_BUTTON_CLASS}
                    data-applied={override === 'applied' ? '' : undefined}
                    onClick={() => {
                      dispatch({ type: 'toggle', name: flag.name })
                    }}
                    type="button"
                  >
                    {/* The drawn mark follows the state; it is no part of the name, which stays one text in both states */}
                    <span aria-hidden="true" className="inline-flex">
                      <UiIcon name={override === 'none' ? 'plus' : 'check'} />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <div className={FOOT_CLASS}>
        <p className={NOTE_CLASS} role="status">
          {state.note === '' ? countSentence(state) : state.note}
        </p>
        <div className={FOOT_ROW_CLASS}>
          <button
            aria-disabled={!canShare(state)}
            className={SHARE_CLASS}
            onClick={() => {
              dispatch({ type: 'share' })
            }}
            type="button"
          >
            Share
          </button>
          <div className={SPLIT_CLASS}>
            <button
              aria-describedby={canApply ? undefined : reasonId}
              aria-disabled={!canApply}
              className={APPLY_CLASS}
              onClick={() => {
                dispatch({ type: 'apply', mode: 'tab' })
              }}
              type="button"
            >
              Apply
            </button>
            {canApply ? null : (
              <span className="sr-only" id={reasonId}>
                Nothing to apply yet.
              </span>
            )}
            <Menu.Root
              onOpenChange={(open) => {
                openMenusRef.current.apply = open
                setIsApplyMenuOpen(open)
              }}
              onOpenChangeComplete={restoreWhenMenuCloses}
              open={isApplyMenuOpen}
            >
              <Menu.Trigger
                aria-label="More ways to apply"
                className={APPLY_MORE_CLASS}
              >
                <ChevronDownIcon />
              </Menu.Trigger>
              <Menu.Portal container={host}>
                <Menu.Positioner align="end" side="top" sideOffset={6}>
                  <Menu.Popup
                    className={MENU_POPUP_CLASS}
                    data-specimen-overlay=""
                  >
                    {APPLY_MODES.map((mode) => (
                      <Menu.Item
                        className={MENU_ITEM_CLASS}
                        key={mode.id}
                        onClick={() => {
                          dispatch({ type: 'apply', mode: mode.id })
                        }}
                      >
                        {mode.label}
                      </Menu.Item>
                    ))}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </div>
        </div>
      </div>
    </>
  )
}
