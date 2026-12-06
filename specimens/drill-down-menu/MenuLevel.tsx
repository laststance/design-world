import type { ActionDispatch, KeyboardEvent, ReactElement } from 'react'

import { NextLevelIcon, PreviousLevelIcon } from '../shared/popup-icons.tsx'

import {
  ARROW_CLASS,
  BACK_BUTTON_CLASS,
  ITEM_CLASS,
  ITEMS_CLASS,
  LEVEL_CLASS,
  TITLE_ROW_CLASS,
  WORD_CLASS,
} from './class-names.ts'
import {
  BACK_ID,
  actionForKey,
  currentPanelId,
  panelOffset,
} from './menu-model.ts'
import type { MenuAction, MenuPanel, MenuState } from './menu-model.ts'

/** What {@link MenuLevel} draws. */
interface MenuLevelProps {
  /** The level's words and items. */
  readonly panel: MenuPanel
  /** The menu's state. */
  readonly state: MenuState
  /** Moves the menu on. */
  readonly dispatch: ActionDispatch<[action: MenuAction]>
  /** The id the level's title takes, which names its group of items. */
  readonly titleId: string
}

/**
 * One level of the menu: its title, a Back button from the second level on, and its items. Every level is on the page
 * from the start; the one that shows sits in the frame, the ones before it have slid out to the left and the others wait
 * at the right, all out of the reader's reach (`inert`), and a level takes its place by sliding.
 *
 * The menu renders one for each panel of the sample menu.
 *
 * @param props - The panel, the state, the dispatcher and the id of the title.
 * @returns The level.
 *
 * @example
 * ```tsx
 * <MenuLevel dispatch={dispatch} panel={PANELS[0]} state={state} titleId="menu-title-0" />
 * ```
 */
export function MenuLevel({
  panel,
  state,
  dispatch,
  titleId,
}: MenuLevelProps): ReactElement {
  const isShowing = panel.id === currentPanelId(state.trail)
  const press = (
    event: KeyboardEvent<HTMLButtonElement>,
    itemId: string,
  ): void => {
    const action = actionForKey(
      event.key,
      panel.items,
      itemId,
      state.trail.length,
    )
    // A key the menu takes is the menu's, and the browser's own (a scroll, a back) is not
    if (action !== null) {
      event.preventDefault()
      dispatch(action)
    }
  }
  return (
    <div
      className={LEVEL_CLASS}
      data-current={isShowing ? '' : undefined}
      data-panel={panel.id}
      inert={!isShowing}
      style={{
        transform: `translateX(${String(panelOffset(panel.id, state.trail))}%)`,
      }}
    >
      <p className={TITLE_ROW_CLASS} id={titleId}>
        {panel.title}
      </p>
      {panel.backTitle === null ? null : (
        <button
          className={BACK_BUTTON_CLASS}
          data-item-id={BACK_ID}
          onClick={() => {
            dispatch({ type: 'back' })
          }}
          type="button"
        >
          <span aria-hidden="true" className={ARROW_CLASS}>
            <PreviousLevelIcon className="size-4" />
          </span>
          Back to {panel.backTitle}
        </button>
      )}
      <div aria-labelledby={titleId} className={ITEMS_CLASS} role="menu">
        {panel.items.map((item) => (
          <button
            aria-disabled={item.isDisabled === true ? true : undefined}
            aria-haspopup={item.children === undefined ? undefined : 'menu'}
            className={ITEM_CLASS}
            data-chosen={state.chosenId === item.id ? '' : undefined}
            data-item-id={item.id}
            key={item.id}
            onClick={() => {
              dispatch({ type: 'activate', id: item.id })
            }}
            onFocus={() => {
              // A press or a Tab that put the keyboard here tells the state, without a move of the focus
              if (state.focusId !== item.id) {
                dispatch({ type: 'focus', id: item.id })
              }
            }}
            onKeyDown={(event) => {
              press(event, item.id)
            }}
            role="menuitem"
            tabIndex={state.focusId === item.id ? 0 : -1}
            type="button"
          >
            <span>{item.label}</span>
            {item.isDisabled === true ? (
              <span className={WORD_CLASS}>Unavailable</span>
            ) : state.chosenId === item.id ? (
              <span className={WORD_CLASS}>Chosen</span>
            ) : item.children === undefined ? null : (
              <span aria-hidden="true" className={ARROW_CLASS}>
                <NextLevelIcon className="size-4" />
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
