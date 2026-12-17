import type { Dispatch, ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  ITEMS,
  countWordsOf,
  doneCountOf,
  isItemDone,
  phaseOf,
} from './checklist-model.ts'
import type {
  ChecklistAction,
  ChecklistItem,
  ChecklistState,
  ItemId,
} from './checklist-model.ts'
import {
  ACTIONS_CLASS,
  BODY_CLASS,
  COUNT_CLASS,
  HEADING_CLASS,
  ITEM_CLASS,
  ITEM_STATUS_CLASS,
  ITEM_TEXT_CLASS,
  ITEM_TITLE_CLASS,
  MARK_CLASS,
  PANEL_CLASS,
  PRIMARY_CLASS,
  QUIET_CLASS,
  SEGMENTS_CLASS,
  SEGMENT_CLASS,
} from './class-names.ts'

/** What {@link ItemRow} draws. */
interface ItemRowProps {
  /** The item. */
  readonly item: ChecklistItem
  /** Whether the item is done. */
  readonly isDone: boolean
  /** Called with the item's id when the reader presses its Show me button. */
  readonly onShowMe: (id: ItemId) => void
}

/**
 * One row of the checklist: a mark, the item's title and help, a word that says To do or Done (so the mark is not the
 * only sign), and, while the item is to do, a Show me button that moves focus to the control that does it.
 *
 * The panel draws one for each item.
 *
 * @param props - The item, whether it is done, and the Show me callback.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <ItemRow isDone={false} item={ITEMS[0]} onShowMe={showMe} />
 * ```
 */
function ItemRow({ item, isDone, onShowMe }: ItemRowProps): ReactElement {
  const doneAttribute = isDone ? '' : undefined
  return (
    <li className={ITEM_CLASS} data-done={doneAttribute} data-item={item.id}>
      <span aria-hidden="true" className={MARK_CLASS} data-done={doneAttribute}>
        <CheckIcon className="size-3.5" />
      </span>
      <div className={ITEM_TEXT_CLASS}>
        <p className={ITEM_TITLE_CLASS}>{item.title}</p>
        <p className="text-xs text-neutral-300">{item.help}</p>
        <p className={ITEM_STATUS_CLASS} data-done={doneAttribute}>
          {isDone ? 'Done' : 'To do'}
        </p>
      </div>
      {/* A done row keeps the room of its Show me, unseen, so that its words wrap as they did and the rows under it stay where they stood (#657) */}
      {isDone ? (
        <span aria-hidden="true" className={`${QUIET_CLASS} invisible`}>
          Show me
        </span>
      ) : (
        <button
          aria-label={`Show me: ${item.title}`}
          className={QUIET_CLASS}
          data-scrolls-by-design="Show me moves focus to the workspace control that completes this checklist item"
          onClick={() => {
            onShowMe(item.id)
          }}
          type="button"
        >
          Show me
        </button>
      )}
    </li>
  )
}

/** What {@link ChecklistPanel} draws. */
interface ChecklistPanelProps {
  /** The checklist's state. */
  readonly state: ChecklistState
  /** Where the buttons send what the reader pressed. */
  readonly dispatch: Dispatch<ChecklistAction>
  /** Called with an item's id when the reader presses its Show me button. */
  readonly onShowMe: (id: ItemId) => void
}

/**
 * The setup checklist. While it is open it shows a count, a bar, a heading, a row for each item and a Dismiss button, which
 * always works. Each row fills as the reader does the real thing in the application. When every item is done the heading
 * says the reader is all set. Set aside, it shrinks to one line with a Show checklist button, and the count keeps
 * growing behind it, so that bringing it back loses nothing.
 *
 * The specimen draws it beside the application's cards.
 *
 * @param props - The state, the dispatch of its reducer and the Show me callback.
 * @returns The panel in the open, the all-set or the set-aside form.
 *
 * @example
 * ```tsx
 * <ChecklistPanel dispatch={dispatch} onShowMe={showMe} state={state} />
 * ```
 */
export function ChecklistPanel({
  state,
  dispatch,
  onShowMe,
}: ChecklistPanelProps): ReactElement {
  const phase = phaseOf(state)
  // A checklist set aside is one line and one button, so it takes no room from the work
  if (phase === 'dismissed') {
    return (
      <section
        aria-label="Setup checklist"
        className={`${PANEL_CLASS} sm:flex-row sm:items-center sm:justify-between`}
        data-checklist-phase={phase}
      >
        <p className="text-sm text-neutral-200 tabular-nums">
          Setup checklist set aside: {countWordsOf(state)}
        </p>
        <button
          className={PRIMARY_CLASS}
          data-onboarding-focus=""
          onClick={() => {
            dispatch({ type: 'reopen' })
          }}
          type="button"
        >
          Show checklist
        </button>
      </section>
    )
  }
  const isAllSet = phase === 'all-set'
  return (
    <section
      aria-labelledby="checklist-heading"
      className={PANEL_CLASS}
      data-checklist-phase={phase}
    >
      <p className={COUNT_CLASS}>{countWordsOf(state)}</p>
      <div
        aria-label="Setup progress"
        aria-valuemax={ITEMS.length}
        aria-valuemin={0}
        aria-valuenow={doneCountOf(state)}
        aria-valuetext={countWordsOf(state)}
        className={SEGMENTS_CLASS}
        role="progressbar"
      >
        {ITEMS.map((item, index) => (
          <span
            className={SEGMENT_CLASS}
            data-reached={index < doneCountOf(state) ? '' : undefined}
            key={item.id}
          />
        ))}
      </div>
      <h2
        className={HEADING_CLASS}
        data-onboarding-focus=""
        id="checklist-heading"
        tabIndex={-1}
      >
        {isAllSet ? 'You are all set' : 'Set up Madderwren'}
      </h2>
      <p className={BODY_CLASS}>
        {isAllSet
          ? 'Every item is done. The checklist can go now, and Help keeps it.'
          : 'Each item ticks itself when you do it in the cards. Skip any of them: Dismiss closes the checklist at any time.'}
      </p>
      <ol className="flex flex-col gap-2">
        {ITEMS.map((item) => (
          <ItemRow
            isDone={isItemDone(state, item.id)}
            item={item}
            key={item.id}
            onShowMe={onShowMe}
          />
        ))}
      </ol>
      <div className={ACTIONS_CLASS}>
        <button
          className={QUIET_CLASS}
          onClick={() => {
            dispatch({ type: 'dismiss' })
          }}
          type="button"
        >
          {isAllSet ? 'Hide checklist' : 'Dismiss checklist'}
        </button>
      </div>
    </section>
  )
}
