import { useId, useMemo, useState } from 'react'
import type { ActionDispatch, KeyboardEvent, ReactElement } from 'react'

import { ChevronDownIcon } from '../shared/popup-icons.tsx'

import {
  CATEGORY_FIELD_CLASS,
  COMBOBOX_CHEVRON_CLASS,
  COMBOBOX_INPUT_CLASS,
  DOT_CLASS,
  DOT_SHAPE_CLASS,
} from './category-class-names.ts'
import {
  activeCategoryOf,
  highlightAfter,
  nameProblemOf,
  optionsOf,
} from './category-model.ts'
import type {
  CategoryAction,
  CategoryState,
  ComboOption,
} from './category-model.ts'
import { CategoryListbox, useListedRows } from './CategoryListbox.tsx'

/** What {@link CategoryCombobox} draws. */
interface CategoryComboboxProps {
  /** The categories and which one is active. */
  readonly state: CategoryState
  /** Moves the categories on. */
  readonly dispatch: ActionDispatch<[action: CategoryAction]>
}

/**
 * The category combobox with a row that creates: a field that shows the active category with its dot and takes typing.
 * Typing narrows the list, and a name that is no category's yet adds a last row, Create "name", which makes the category
 * and switches to it in the same keystroke. No such row is offered for a name that exists (whatever its case), and it is
 * offered even while other categories match, so that Work never stands in the way of Workout. The arrow keys move the
 * highlight (the focus stays in the field), Enter takes the highlighted row, Escape closes the list and gives the field
 * back its category's name, and leaving the field does the same.
 *
 * The list is always in the page and closed by a mark (`data-closed`): it fades in from 95 % of its size and fades out to
 * it with the rows it showed, as the Base UI popups of the picker footer do, and under reduced motion it shows and goes
 * at once.
 *
 * The create-inline variant draws it in the journal's bar.
 *
 * @param props - The categories and the dispatcher.
 * @returns The field, its list while it is open, and a line that says why a typed name cannot be created.
 *
 * @example
 * ```tsx
 * <CategoryCombobox dispatch={dispatch} state={state} />
 * ```
 */
export function CategoryCombobox({
  state,
  dispatch,
}: CategoryComboboxProps): ReactElement {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlight, setHighlight] = useState(0)
  const listId = useId()
  const active = activeCategoryOf(state)
  const options = useMemo(
    () => optionsOf(state.categories, query),
    [state.categories, query],
  )
  const isShown = isOpen && options.length > 0
  const shownHighlight = Math.min(highlight, options.length - 1)
  const listed = useListedRows(options, shownHighlight, isShown)
  const problem =
    query.trim() === '' ? null : nameProblemOf(state.categories, query, null)
  const close = (): void => {
    setIsOpen(false)
    setQuery('')
    setHighlight(0)
  }
  const choose = (option: ComboOption | undefined): void => {
    // A list with nothing in it has nothing to choose
    if (option === undefined) {
      return
    }
    dispatch(
      option.kind === 'create'
        ? { type: 'create', name: option.name }
        : { type: 'select', id: option.category.id },
    )
    close()
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Enter takes the highlighted row while the list is open
    if (event.key === 'Enter' && isShown) {
      event.preventDefault()
      choose(options[shownHighlight])
      return
    }
    // Escape closes the list, and the first one is the list's own, not the specimen's
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault()
      close()
      return
    }
    const next = highlightAfter(event.key, options.length, shownHighlight)
    // An arrow, Home or End moves the highlight, and opens the list if it was shut
    if (next !== null) {
      event.preventDefault()
      setIsOpen(true)
      setHighlight(next)
    }
  }
  return (
    <div className="flex flex-col gap-1">
      <div
        className={`${CATEGORY_FIELD_CLASS} relative w-64 max-w-full gap-0 px-0 pl-3`}
        onBlur={(event) => {
          // The focus left the whole control: the list closes and the field shows the category again
          if (!event.currentTarget.contains(event.relatedTarget)) {
            close()
          }
        }}
      >
        <span
          aria-hidden="true"
          className={`${DOT_SHAPE_CLASS} ${DOT_CLASS[active.color]} mr-2`}
        />
        <input
          aria-activedescendant={
            isShown ? `${listId}-${String(shownHighlight)}` : undefined
          }
          aria-autocomplete="list"
          aria-controls={isShown ? listId : undefined}
          aria-expanded={isShown}
          aria-label="Category"
          className={COMBOBOX_INPUT_CLASS}
          onChange={(event) => {
            setQuery(event.target.value)
            setIsOpen(true)
            setHighlight(0)
          }}
          onClick={() => {
            setIsOpen(true)
          }}
          onKeyDown={onKeyDown}
          placeholder={isOpen ? 'Find or create…' : undefined}
          role="combobox"
          type="text"
          value={isOpen ? query : active.name}
        />
        <button
          aria-label="Show categories"
          className={COMBOBOX_CHEVRON_CLASS}
          onClick={(event) => {
            setIsOpen(!isOpen)
            event.currentTarget.parentElement?.querySelector('input')?.focus()
          }}
          onMouseDown={(event) => {
            // Pressing the chevron must not take the focus out of the field
            event.preventDefault()
          }}
          tabIndex={-1}
          type="button"
        >
          <ChevronDownIcon className="size-4" />
        </button>
        <CategoryListbox
          activeId={active.id}
          id={listId}
          isShown={isShown}
          onChoose={choose}
          onHighlight={setHighlight}
          rows={listed}
        />
      </div>
      {problem !== null && options.length === 0 ? (
        <p className="text-xs text-neutral-300" role="status">
          {problem}
        </p>
      ) : null}
    </div>
  )
}
