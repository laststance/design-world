import { useState } from 'react'
import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  COMBOBOX_LIST_CLASS,
  CREATE_OPTION_CLASS,
  DOT_CLASS,
  DOT_SHAPE_CLASS,
  OPTION_CLASS,
} from './category-class-names.ts'
import type { ComboOption } from './category-model.ts'

/** The rows of the combobox's list and which of them is highlighted. */
interface ListedRows {
  /** The rows, in order. */
  readonly options: readonly ComboOption[]
  /** The place of the highlighted row. */
  readonly highlight: number
}

/**
 * Keeps the rows that the list showed the last time it was open, so that the list fades out with what it showed. The list
 * is always in the page, and a close resets the typed words, which would give it the whole list of categories (and no
 * highlight) for the 150 ms that it fades; the rows it showed stay until it opens again.
 *
 * The category combobox calls it on every render.
 *
 * @param options - The rows that the typed words give now.
 * @param highlight - The place of the highlighted row now.
 * @param isShown - Whether the list is open.
 * @returns The rows to draw: the live ones while the list is open, the remembered ones once it is closed.
 *
 * @example
 * ```tsx
 * const rows = useListedRows(options, highlight, isOpen)
 * ```
 */
export function useListedRows(
  options: readonly ComboOption[],
  highlight: number,
  isShown: boolean,
): ListedRows {
  const [remembered, setRemembered] = useState<ListedRows>({
    options,
    highlight,
  })
  // While the list is open the rows follow the typing, and the latest of them are remembered
  if (
    isShown &&
    (remembered.options !== options || remembered.highlight !== highlight)
  ) {
    setRemembered({ options, highlight })
  }
  return isShown ? { options, highlight } : remembered
}

/** What {@link CategoryListbox} draws. */
interface CategoryListboxProps {
  /** The id of the list, which the field's `aria-controls` names and the rows' ids start with. */
  readonly id: string
  /** The rows to draw and the highlighted one. */
  readonly rows: ListedRows
  /** Whether the list is open; a closed list is in the page, faded out and out of reach. */
  readonly isShown: boolean
  /** The id of the active category, which gets a mark. */
  readonly activeId: string
  /** Called with a row when the reader presses it. */
  readonly onChoose: (option: ComboOption) => void
  /** Called with the place of a row when the pointer comes onto it. */
  readonly onHighlight: (place: number) => void
}

/**
 * The combobox's list: the rows of the categories that match the typed words and, last, the row that creates the typed
 * name. It is always in the page and closed by a mark (`data-closed`): it fades in from 95 % of its size and fades out to
 * it ({@link COMBOBOX_LIST_CLASS}), and under reduced motion it shows and goes at once. While it is open it carries the
 * marks that tell the specimen's frame an overlay is open (`data-specimen-overlay`, `data-open`).
 *
 * The category combobox draws it under its field.
 *
 * @param props - The id, the rows, whether the list is open, the active category and the two handlers.
 * @returns The list.
 *
 * @example
 * ```tsx
 * <CategoryListbox activeId="general" id={listId} isShown onChoose={choose} onHighlight={setHighlight} rows={rows} />
 * ```
 */
export function CategoryListbox({
  id,
  rows,
  isShown,
  activeId,
  onChoose,
  onHighlight,
}: CategoryListboxProps): ReactElement {
  return (
    <ul
      aria-label="Categories"
      className={COMBOBOX_LIST_CLASS}
      data-closed={isShown ? undefined : ''}
      data-open={isShown ? '' : undefined}
      data-specimen-overlay=""
      id={id}
      role="listbox"
    >
      {rows.options.map((option, place) => (
        <li
          aria-selected={place === rows.highlight}
          className={
            option.kind === 'create' ? CREATE_OPTION_CLASS : OPTION_CLASS
          }
          data-highlighted={place === rows.highlight ? '' : undefined}
          id={`${id}-${String(place)}`}
          key={option.kind === 'create' ? 'create' : option.category.id}
          onClick={() => {
            onChoose(option)
          }}
          onMouseDown={(event) => {
            // Pressing a row must not take the focus out of the field
            event.preventDefault()
          }}
          onMouseEnter={() => {
            onHighlight(place)
          }}
          role="option"
        >
          {option.kind === 'create' ? (
            <>
              <span aria-hidden="true">+</span>
              Create “{option.name}”
            </>
          ) : (
            <>
              <span
                aria-hidden="true"
                className={`${DOT_SHAPE_CLASS} ${DOT_CLASS[option.category.color]}`}
              />
              {option.category.name}
              {option.category.id === activeId ? (
                <CheckIcon className="ml-auto size-4 shrink-0" />
              ) : null}
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
