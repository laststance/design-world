import { ContextMenu } from '@base-ui/react/context-menu'
import { useState } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  MENU_DESTRUCTIVE_ITEM_CLASS,
  MENU_ITEM_CLASS,
  MENU_POPUP_CLASS,
  MENU_SEPARATOR_CLASS,
} from '../shared/popup-class-names.ts'

import { InspectorPanel } from './InspectorPanel.tsx'
import {
  PACK_META_CLASS,
  PACK_NAME_CLASS,
  PACK_OPTION_CLASS,
  PACK_SPLIT_CLASS,
  PACK_STATUS_LINE_CLASS,
  PACK_TEXT_BUTTON_CLASS,
  PACK_TOOLBAR_CLASS,
} from './pack-class-names.ts'
import {
  clickActionOf,
  listKeyPlanOf,
  LINK_LABELS,
  packsIn,
  remainingPacks,
  visiblePacks,
} from './pack-model.ts'
import { INSPECTOR_STATES, INSPECTOR_STATES_INTRO } from './pack-states.tsx'
import {
  NoPacks,
  PackListMessage,
  PackPage,
  PackSearchFields,
  PackSection,
  sourceLabel,
} from './PackParts.tsx'
import { usePackList } from './use-pack-list.ts'

/**
 * Bulk action bar, Inspector: a list of made-up packs with no check boxes at all. A click selects that pack alone and the
 * panel beside the list says what it is; Ctrl or Command with a click adds or removes one pack, Shift with a click extends
 * a range, Ctrl or Command with A selects every shown pack. With two or more selected the panel lists them, each with a
 * cross, and holds Copy to… and Delete with the count in the verb; a right-click, a long press or Shift+F10 opens the same
 * actions at the row. The list is a multi-select listbox: one row is in the Tab order, the arrows move the focus, Shift
 * with an arrow extends the selection and Space adds or removes the row. A switch makes a plain tap add one pack, for a
 * screen with no modifier keys. A status line under the list names these keys.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `bulk-action-bar--inspector`. The
 * state a specimen starts in makes no difference to a list, so it takes no props.
 *
 * @returns The page with the list, the inspector, the status line, the context menu and the key of states.
 *
 * @example
 * ```tsx
 * <Inspector />
 * ```
 */
export default function Inspector(): ReactElement {
  const { state, dispatch, count, returnFocusRef, onKeyDown } =
    usePackList<HTMLButtonElement>()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isTapAdding, setIsTapAdding] = useState(false)
  const packs = visiblePacks(state)
  const ids = packs.map((pack) => pack.id)
  // The one row in the Tab order: the one the keyboard was on, else the anchor, else the first
  const tabId = activeId ?? state.anchorId ?? ids[0] ?? null
  const onListKeys = (event: KeyboardEvent<HTMLUListElement>): void => {
    const plan = listKeyPlanOf(
      event.key,
      { shift: event.shiftKey, command: event.ctrlKey || event.metaKey },
      ids,
      tabId,
      state.anchorId,
    )
    // A key the list does not take goes on to the section, which handles Escape and Ctrl or Command with A
    if (plan === null) {
      return
    }
    event.preventDefault()
    // Each action of the plan moves the selection one step
    for (const action of plan.actions) {
      dispatch(action)
    }
    // An arrow moves the focus to the pack it reached
    if (plan.focusId !== null) {
      setActiveId(plan.focusId)
      event.currentTarget
        .querySelector<HTMLElement>(`[data-pack="${plan.focusId}"]`)
        ?.focus()
    }
  }
  return (
    <AppScreen>
      <PackPage
        lead="No check boxes: click a pack to see it, Ctrl, Command or Shift with a click to select more, or switch on Tap adds. The panel holds the actions."
        intro={INSPECTOR_STATES_INTRO}
        states={INSPECTOR_STATES}
        title="Template packs"
      >
        <PackSection count={count} onKeyDown={onKeyDown}>
          <PackListMessage dispatch={dispatch} state={state} />
          <div className={PACK_SPLIT_CLASS}>
            <div className="flex min-w-0 flex-col gap-2">
              <div className={PACK_TOOLBAR_CLASS}>
                <PackSearchFields dispatch={dispatch} state={state} />
              </div>
              {packs.length === 0 ? (
                <NoPacks />
              ) : (
                <ContextMenu.Root>
                  <ContextMenu.Trigger className="block rounded-lg border border-white/10 bg-neutral-900/40">
                    <ul
                      aria-label="Packs"
                      aria-multiselectable="true"
                      onKeyDown={onListKeys}
                      role="listbox"
                    >
                      {packs.map((pack) => (
                        <li
                          aria-selected={state.selectedIds.includes(pack.id)}
                          className={PACK_OPTION_CLASS}
                          data-pack={pack.id}
                          key={pack.id}
                          onClick={(event) => {
                            dispatch(
                              clickActionOf(
                                pack.id,
                                {
                                  shift: event.shiftKey,
                                  command: event.ctrlKey || event.metaKey,
                                },
                                isTapAdding,
                              ),
                            )
                          }}
                          onContextMenu={() => {
                            // A row that was not selected is selected first, as in a file manager
                            if (!state.selectedIds.includes(pack.id)) {
                              dispatch({ type: 'only', id: pack.id })
                            }
                          }}
                          onFocus={() => {
                            setActiveId(pack.id)
                          }}
                          role="option"
                          tabIndex={pack.id === tabId ? 0 : -1}
                        >
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className={PACK_NAME_CLASS}>{pack.name}</span>
                            <span className={PACK_META_CLASS}>
                              {sourceLabel(pack)} · {LINK_LABELS[pack.link]}
                              {pack.isLocked ? ' · Locked' : ''}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </ContextMenu.Trigger>
                  <ContextMenu.Portal>
                    <ContextMenu.Positioner>
                      <ContextMenu.Popup
                        className={MENU_POPUP_CLASS}
                        data-specimen-overlay=""
                      >
                        <ContextMenu.Item
                          className={MENU_ITEM_CLASS}
                          disabled={count === 0}
                          onClick={() => {
                            dispatch({ type: 'copy' })
                          }}
                        >
                          Copy {count} to…
                        </ContextMenu.Item>
                        <ContextMenu.Item
                          className={MENU_DESTRUCTIVE_ITEM_CLASS}
                          disabled={count === 0}
                          onClick={() => {
                            dispatch({ type: 'askDelete' })
                          }}
                        >
                          Delete {packsIn(count)}
                        </ContextMenu.Item>
                        <ContextMenu.Separator
                          className={MENU_SEPARATOR_CLASS}
                        />
                        <ContextMenu.Item
                          className={MENU_ITEM_CLASS}
                          onClick={() => {
                            dispatch({
                              type: 'scope',
                              scope: { kind: 'visible' },
                            })
                          }}
                        >
                          Select all
                        </ContextMenu.Item>
                        <ContextMenu.Item
                          className={MENU_ITEM_CLASS}
                          onClick={() => {
                            dispatch({ type: 'clear' })
                          }}
                        >
                          Deselect all
                        </ContextMenu.Item>
                      </ContextMenu.Popup>
                    </ContextMenu.Positioner>
                  </ContextMenu.Portal>
                </ContextMenu.Root>
              )}
              <div className={PACK_STATUS_LINE_CLASS}>
                <span className="tabular-nums">
                  {count} of {remainingPacks(state).length} selected
                </span>
                <span>
                  Ctrl or Command-click adds · Shift-click extends · Ctrl or
                  Command with A selects all · right-click for actions
                </span>
                <button
                  aria-pressed={isTapAdding}
                  className={`${PACK_TEXT_BUTTON_CLASS} max-md:scroll-mb-56 active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150 aria-pressed:bg-white aria-pressed:text-neutral-950 aria-pressed:no-underline aria-pressed:hover:bg-neutral-200 aria-pressed:active:bg-neutral-400`}
                  onClick={() => {
                    setIsTapAdding(!isTapAdding)
                  }}
                  ref={returnFocusRef}
                  type="button"
                >
                  Tap adds to selection
                </button>
              </div>
            </div>
            <InspectorPanel dispatch={dispatch} state={state} />
          </div>
        </PackSection>
      </PackPage>
    </AppScreen>
  )
}
