import { Checkbox } from '@base-ui/react/checkbox'
import { useEffect, useId, useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { FOOT_FADE_HEIGHT_PX } from '../shared/foot-fade-class-names.ts'
import { CheckIcon } from '../shared/popup-icons.tsx'
import { UiIcon } from '../shared/ui-icons.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  CHIP_AREA_CLASS,
  CHIP_CLASS,
  CHIP_MARK_CLASS,
  CHIP_REMOVE_CLASS,
  CHIP_TOGGLE_CLASS,
  FOOT_CLASS,
  INPUT_CLASS,
  INPUT_ROW_CLASS,
  LABEL_CLASS,
  LABEL_ROW_CLASS,
  LIST_CLASS,
  NOTE_CLASS,
  PAGE_CLASS,
  PANEL_CLASS,
  PANEL_HEAD_CLASS,
  PANEL_TITLE_CLASS,
  PLUS_CLASS,
  READOUT_CLASS,
  ROW_CLASS,
  ROW_EFFECT_CLASS,
  ROW_NAME_CLASS,
} from './upward-class-names.ts'
import {
  initialUpward,
  keyEventOf,
  matchTokens,
  readoutOf,
  scrollTopFor,
  upwardReducer,
} from './upward-model.ts'
import { UpwardStateKey } from './UpwardStateKey.tsx'

/**
 * Combobox, Upward list that adds a chip: a narrow tool panel with its input pinned at the foot. Typing opens a list
 * above the input, capped at 224 px and scrolling inside, narrowing as letters are typed and closing when nothing matches.
 * Each row shows a name and, at the right, what choosing it does. A plus button shows only once the input has text, in a
 * slot that is always there so the input never changes width, and adds exactly what is typed. A chosen row becomes a chip
 * whose check box turns the item on and off; the focus stays in the input throughout (`aria-activedescendant`).
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `combobox--upward-list-add-chip`. It starts with the list open on `pad`, or with an empty input.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the panel and the key of states.
 *
 * @example
 * ```tsx
 * <UpwardPanel initialState="open" />
 * ```
 */
export default function UpwardPanel({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    upwardReducer,
    initialState === 'open',
    initialUpward,
  )
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()
  const matches = matchTokens(state.query)
  const isShown = state.isOpen && matches.length > 0
  // The room a row the keys reach keeps above the list's foot: the fade's height, none for a row the mouse is on, which
  // must not scroll under the pointer
  const revealRoomRef = useRef(0)
  // The highlighted row stays inside the capped list, clear of its foot's fade when the keys moved it there
  useEffect(() => {
    const list = listRef.current
    const row = list?.children[state.highlight]
    // A shut list, or a row not drawn yet, has nothing to bring into sight
    if (list !== null && list !== undefined && row instanceof HTMLElement) {
      list.scrollTop = scrollTopFor(
        row.offsetTop,
        row.offsetHeight,
        list.scrollTop,
        list.clientHeight - revealRoomRef.current,
      )
    }
  }, [state.highlight, isShown])
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    revealRoomRef.current = FOOT_FADE_HEIGHT_PX
    const keyed = keyEventOf(event.key, isShown)
    // A key that is not the input's goes on to the page
    if (keyed !== null) {
      event.preventDefault()
      dispatch(keyed)
    }
  }
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <section aria-labelledby="panel-title" className={PANEL_CLASS}>
          <div className={PANEL_HEAD_CLASS}>
            <h1 className={PANEL_TITLE_CLASS} id="panel-title">
              Selected: card
            </h1>
          </div>
          <ul aria-label="Tokens" className={CHIP_AREA_CLASS}>
            {state.chips.map((chip) => (
              <li className={CHIP_CLASS} key={chip.name}>
                <Checkbox.Root
                  checked={chip.isOn}
                  className={CHIP_TOGGLE_CLASS}
                  onCheckedChange={() => {
                    dispatch({ type: 'toggle', name: chip.name })
                  }}
                >
                  <span className={CHIP_MARK_CLASS}>
                    <Checkbox.Indicator
                      render={(props) => (
                        <span {...props}>
                          <CheckIcon className="size-3" />
                        </span>
                      )}
                    />
                  </span>
                  {chip.name}
                </Checkbox.Root>
                <button
                  aria-label={`Remove ${chip.name}`}
                  className={CHIP_REMOVE_CLASS}
                  onClick={() => {
                    dispatch({ type: 'remove', name: chip.name })
                    inputRef.current?.focus()
                  }}
                  type="button"
                >
                  <UiIcon name="close" />
                </button>
              </li>
            ))}
          </ul>
          <div className={FOOT_CLASS}>
            <div className={LABEL_ROW_CLASS}>
              <label className={LABEL_CLASS} htmlFor="token-input">
                Add tokens
              </label>
              <span className={READOUT_CLASS}>{readoutOf(state.chips)}</span>
            </div>
            <div className={INPUT_ROW_CLASS}>
              <input
                aria-activedescendant={
                  isShown ? `${listId}-${String(state.highlight)}` : undefined
                }
                aria-autocomplete="list"
                aria-controls={isShown ? listId : undefined}
                aria-expanded={isShown}
                autoComplete="off"
                className={INPUT_CLASS}
                data-specimen-start=""
                id="token-input"
                onBlur={() => {
                  dispatch({ type: 'close' })
                }}
                onChange={(event) => {
                  dispatch({ type: 'type', query: event.target.value })
                }}
                onKeyDown={onKeyDown}
                placeholder="pad, gap, fade"
                ref={inputRef}
                role="combobox"
                spellCheck={false}
                type="text"
                value={state.query}
              />
              <button
                aria-label="Add typed token"
                className={PLUS_CLASS}
                data-empty={state.query.trim() === '' ? '' : undefined}
                onClick={() => {
                  dispatch({ type: 'add-typed' })
                  inputRef.current?.focus()
                }}
                onMouseDown={(event) => {
                  // A press on the button must not take the focus out of the input
                  event.preventDefault()
                }}
                type="button"
              >
                <UiIcon className="size-5" name="plus" />
              </button>
              {isShown ? (
                <ul
                  aria-label="Tokens that match"
                  className={LIST_CLASS}
                  data-covers-by-design="the variant is the list that opens upward, and its open list lies over the chips it adds to"
                  data-open=""
                  data-specimen-overlay=""
                  id={listId}
                  ref={listRef}
                  role="listbox"
                >
                  {matches.map((token, index) => (
                    <li
                      aria-selected={index === state.highlight}
                      className={ROW_CLASS}
                      id={`${listId}-${String(index)}`}
                      key={token.name}
                      onClick={() => {
                        dispatch({ type: 'add-row', index })
                        inputRef.current?.focus()
                      }}
                      onMouseDown={(event) => {
                        // A press on a row must not take the focus out of the input
                        event.preventDefault()
                      }}
                      onMouseEnter={() => {
                        revealRoomRef.current = 0
                        dispatch({ type: 'hover', index })
                      }}
                      role="option"
                    >
                      <UiIcon className="size-4 shrink-0" name="code" />
                      <span className={ROW_NAME_CLASS}>{token.name}</span>
                      <span className={ROW_EFFECT_CLASS}>{token.effect}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        </section>
        <p className={NOTE_CLASS} role="status">
          {state.note}
        </p>
        <UpwardStateKey />
      </div>
    </AppScreen>
  )
}
