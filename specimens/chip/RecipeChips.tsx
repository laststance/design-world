import { useReducer, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'
import { changeAndFocusInPlace } from '../shared/focus-in-place.ts'
import { handFocus } from '../shared/hand-focus.ts'
import { listSlotsOf, slotIndexOf } from '../shared/held-rooms.ts'
import type { HeldRoom } from '../shared/held-rooms.ts'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import {
  chipReducer,
  dishesFor,
  FILTER_CHOICES,
  initialChipState,
  suggestionsFor,
} from './chip-model.ts'
import { ActionChip, FilterChip, InputChip } from './chip-parts.tsx'
import {
  DISH_LIST_CLASS,
  FIELD_CLASS,
  FIELD_EMPTY_CLASS,
  FIELD_INPUT_CLASS,
  GROUP_HEADING_CLASS,
  HELD_CHIP_CLASS,
  NO_MATCH_CLASS,
} from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/**
 * Chip, Recipe chips: a made-up recipe finder with three kinds of chip. Filter chips toggle and narrow a list of dishes
 * (they are buttons that say `aria-pressed` and show a check mark when on); input chips are the ingredients in a field,
 * each with a remove button named after it, added with Enter and taken off the end with Backspace; suggestion and assist
 * chips do one thing when pressed; a suggestion goes once it is added, and the chip now in its place takes the focus. A
 * live region says every add, removal and filter in words. Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `chip--recipe-chips`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the three groups of chips, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <RecipeChips />
 * ```
 */
export default function RecipeChips(): ReactElement {
  const [state, dispatch] = useReducer(chipReducer, undefined, initialChipState)
  // What the text box holds is a draft until Enter makes it a chip
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const filtersRef = useRef<HTMLDivElement>(null)
  // A removed chip keeps its place, empty and dashed, for good, as the pills and the tags do: a room let go 1.5s after a
  // finger's press closed the field up under a later press, 52px (#657)
  const [rooms, setRooms] = useState<readonly HeldRoom[]>([])
  const holdRoom = (room: HeldRoom): void => {
    setRooms((held) => [...held.filter((one) => one.id !== room.id), room])
  }
  const dishes = dishesFor(state.filters)
  const suggestions = suggestionsFor(state.ingredients)
  const ingredientSlots = listSlotsOf(
    state.ingredients.map((name) => ({ id: name })),
    rooms,
  )

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    dispatch({ type: 'add', text: draft })
    setDraft('')
  }

  const pressKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Backspace in an empty box takes the last chip off, as it takes the last letter off a word
    if (event.key === 'Backspace' && draft === '') {
      dispatch({ type: 'remove-last' })
    }
  }

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Press the chips: filters narrow the dishes, ingredients are added in the field and removed with their button, and the outlined chips do one thing. Nothing is saved."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Recipe finder"
      >
        <h2 className={GROUP_HEADING_CLASS} id="filters-heading">
          Filter chips
        </h2>
        <div
          aria-labelledby="filters-heading"
          className="flex flex-wrap items-center gap-2 [&>*]:basis-[calc((470px_-_100%)*999)] [&>*]:min-w-max [&>*]:shrink"
          ref={filtersRef}
          role="group"
        >
          {FILTER_CHOICES.map((choice, index) => (
            <FilterChip
              isSelected={state.filters.includes(choice.id)}
              isStart={index === 0}
              key={choice.id}
              label={choice.label}
              onPress={() => {
                dispatch({ type: 'toggle', id: choice.id })
              }}
            />
          ))}
          {state.filters.length > 0 ? (
            <ActionChip
              onPress={() => {
                flushSync(() => {
                  dispatch({ type: 'clear' })
                })
                // Clear filters goes with the filters it clears: the first filter chip takes the focus, never the page
                // body, with the keyboard's ring only after a key (issue #626)
                handFocus(filtersRef.current?.querySelector('button'))
              }}
            >
              Clear filters
            </ActionChip>
          ) : null}
        </div>
        {dishes.length === 0 ? (
          <p className={NO_MATCH_CLASS}>
            No dish has every one of these. Clear a filter to see more.
          </p>
        ) : (
          <ul aria-label="Dishes" className={DISH_LIST_CLASS}>
            {dishes.map((dish) => (
              <li
                className="px-3 py-2 text-sm text-neutral-100"
                key={dish.name}
              >
                {dish.name}
              </li>
            ))}
          </ul>
        )}
        <h2 className={GROUP_HEADING_CLASS} id="ingredients-heading">
          Input chips
        </h2>
        <form
          aria-labelledby="ingredients-heading"
          className={FIELD_CLASS}
          onSubmit={submit}
        >
          {ingredientSlots.length === 0 ? (
            <p className={FIELD_EMPTY_CLASS}>No ingredients yet.</p>
          ) : (
            <ul aria-label="Ingredients" className="flex flex-wrap gap-2">
              {ingredientSlots.map((slot) =>
                // A room stands where a removed chip stood, at the same size, so the next chip's Remove button stays clear
                slot.type === 'room' ? (
                  <li
                    aria-hidden="true"
                    className={HELD_CHIP_CLASS}
                    data-room={slot.id}
                    key={slot.id}
                    style={{ height: slot.heightPx, width: slot.widthPx }}
                  />
                ) : (
                  <InputChip
                    key={slot.item.id}
                    name={slot.item.id}
                    onRemove={(event) => {
                      // A pointer press leaves the chip's room for good; a keyboard press moves the focus on directly
                      if (event.detail > 0) {
                        const rect = event.currentTarget
                          .closest('li')
                          ?.getBoundingClientRect()
                        holdRoom({
                          id: slot.item.id,
                          listId: 'ingredients',
                          index: slotIndexOf(ingredientSlots, slot.item.id),
                          heightPx: rect?.height ?? 0,
                          widthPx: rect?.width ?? 0,
                        })
                      }
                      dispatch({ type: 'remove', name: slot.item.id })
                      // The chip is gone from the page, so the focus goes to the text box without scrolling the window
                      inputRef.current?.focus({ preventScroll: true })
                    }}
                  />
                ),
              )}
            </ul>
          )}
          <input
            aria-label="Add an ingredient"
            autoComplete="off"
            className={FIELD_INPUT_CLASS}
            onChange={(event) => {
              setDraft(event.currentTarget.value)
            }}
            onKeyDown={pressKey}
            placeholder="Type, then press Enter"
            ref={inputRef}
            type="text"
            value={draft}
          />
        </form>
        <h2 className={GROUP_HEADING_CLASS} id="actions-heading">
          Suggestion and assist chips
        </h2>
        <div
          aria-labelledby="actions-heading"
          className="flex flex-wrap items-center gap-2"
          ref={actionsRef}
          role="group"
        >
          {suggestions.map((suggestion) => (
            <ActionChip
              key={suggestion}
              label={`Add ${suggestion}`}
              onPress={(event) => {
                // The suggestion goes once it is added: the chip now in its place takes the focus, never the page body
                changeAndFocusInPlace(
                  event.currentTarget,
                  actionsRef.current,
                  () => {
                    dispatch({ type: 'add', text: suggestion })
                  },
                )
              }}
            >
              {suggestion}
            </ActionChip>
          ))}
          <ActionChip
            onPress={() => {
              dispatch({ type: 'timer' })
            }}
          >
            Start 10 min timer
          </ActionChip>
          <ActionChip
            isDisabled={state.ingredients.length === 0}
            onPress={() => {
              dispatch({ type: 'share' })
            }}
          >
            Share list
          </ActionChip>
        </div>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last press: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
