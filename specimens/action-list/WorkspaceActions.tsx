import { useEffect, useId, useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { KeyList } from '../shared/KeyList.tsx'
import type { KeyRow } from '../shared/KeyList.tsx'
import { groupsOf } from '../shared/listbox-model.ts'
import { ListboxView } from '../shared/ListboxView.tsx'
import { OptionMark } from '../shared/OptionMark.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  initialActionListState,
  itemsOf,
  MODE_CHOICES,
  reduceActionList,
  SYNC_DURATION_MS,
} from './action-list-model.ts'
import type { ActionItem } from './action-list-model.ts'
import {
  DANGER_ITEM_CLASS,
  GROUP_CLASS,
  GROUP_LABEL_CLASS,
  ITEM_CLASS,
  LIST_CLASS,
} from './class-names.ts'
import { ItemFace } from './ItemFace.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/** The keys of the three modes, for the list of keys under the list. */
const KEY_ROWS: readonly KeyRow[] = [
  {
    keys: 'Tab',
    words:
      'Commands: each item is a button with its own Tab stop. Choice lists: one Tab stop for the whole list.',
  },
  {
    keys: 'Enter, Space',
    words:
      'Commands: run the item. Choice lists: choose it (Space flips an item in the several-choices list).',
  },
  {
    keys: 'Up, Down, Home, End',
    words: 'Choice lists: move the focus through the items.',
  },
  {
    keys: 'A letter',
    words: 'Choice lists: jump to the next item that starts with it.',
  },
]

/** What {@link CommandList} draws. */
interface CommandListProps {
  /** The commands, in order; neighbours with the same group heading form a group. */
  readonly items: readonly ActionItem[]
  /** Called with the id of a command when it is pressed. */
  readonly onRun: (id: string) => void
}

/**
 * The commands of the action list: a list of groups, each a heading over a list of buttons, with a line between the
 * groups. Every item is a native button, so Tab, Enter, Space and a press work with no script of ours, and an item that is
 * off keeps its place in the Tab order and says aria-disabled.
 *
 * The specimen draws it in the `actions` mode.
 *
 * @param props - The commands and the handler of a press.
 * @returns The list.
 *
 * @example
 * ```tsx
 * <CommandList items={itemsOf(state)} onRun={(id) => dispatch({ type: 'run', id })} />
 * ```
 */
function CommandList({ items, onRun }: CommandListProps): ReactElement {
  const idPrefix = useId()
  return (
    <ul aria-label="Project commands" className={LIST_CLASS}>
      {groupsOf(items).map((group, groupIndex) => {
        const headingId = `${idPrefix}-${String(groupIndex)}`
        return (
          <li className={GROUP_CLASS} key={headingId}>
            {group.label === undefined ? null : (
              <div className={GROUP_LABEL_CLASS} id={headingId}>
                {group.label}
              </div>
            )}
            <ul
              aria-labelledby={
                group.label === undefined ? undefined : headingId
              }
            >
              {group.options.map((item) => (
                <li key={item.id}>
                  <button
                    aria-busy={item.isLoading === true ? true : undefined}
                    aria-disabled={item.isDisabled === true ? true : undefined}
                    className={
                      item.isDanger === true ? DANGER_ITEM_CLASS : ITEM_CLASS
                    }
                    onClick={() => {
                      onRun(item.id)
                    }}
                    type="button"
                  >
                    <ItemFace item={item} />
                  </button>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Action list, Project actions: the one list body in three uses. As commands it is a column of buttons in two groups,
 * each with a picture, a label, a description and words at its end; one is off, one is at work for a moment, and one
 * destroys. As a choice of one it is a listbox of views, and as a choice of several a listbox of columns. A switch above
 * the list changes the use. Nothing is changed: the status line says what a press would have done.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `action-list--project-actions`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the switch, the list, the status line, the list of keys and the key of states.
 *
 * @example
 * ```tsx
 * <WorkspaceActions />
 * ```
 */
export default function WorkspaceActions(): ReactElement {
  const [state, dispatch] = useReducer(
    reduceActionList,
    undefined,
    initialActionListState,
  )
  const items = itemsOf(state)

  // Sync now stays at work for a moment and then says it is done; the timer ends with the page or the next press
  useEffect(() => {
    // Only a sync that is at work needs its timer
    if (state.syncStatus !== 'syncing') {
      return undefined
    }
    const timer = window.setTimeout(() => {
      dispatch({ type: 'sync-finished' })
    }, SYNC_DURATION_MS)
    return (): void => {
      window.clearTimeout(timer)
    }
  }, [state.syncStatus])

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Press an item, or switch the list to a choice of one or of several. Nothing is changed: the line under the list says what a press would do."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Project: Launch plan"
      >
        <RadioRow
          choices={MODE_CHOICES}
          // Three choices in one row on a 390 px phone: the group never wraps inside its round edge
          isCompact
          label="Use the list for"
          onChange={(mode) => {
            dispatch({ type: 'mode', mode })
          }}
          value={state.mode}
        />
        {state.mode === 'actions' ? (
          <CommandList
            items={items}
            onRun={(id) => {
              dispatch({ type: 'run', id })
            }}
          />
        ) : (
          <ListboxView<ActionItem>
            groupClassName={GROUP_CLASS}
            groupLabelClassName={GROUP_LABEL_CLASS}
            label={state.mode === 'single' ? 'View' : 'Columns'}
            listClassName={LIST_CLASS}
            mode={state.mode}
            onStateChange={(next) => {
              dispatch({
                type: state.mode === 'single' ? 'view' : 'columns',
                next,
              })
            }}
            optionClassName={ITEM_CLASS}
            options={items}
            renderOption={(item, flags) => (
              <ItemFace
                item={item}
                mark={
                  <OptionMark
                    isSelected={flags.isSelected}
                    kind={state.mode === 'single' ? 'check' : 'box'}
                  />
                }
              />
            )}
            state={state.mode === 'single' ? state.view : state.columns}
          />
        )}
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last press: </span>
          {state.message}
        </p>
        <KeyList heading="Keys" rows={KEY_ROWS} />
      </PopupDemoPage>
    </AppScreen>
  )
}
