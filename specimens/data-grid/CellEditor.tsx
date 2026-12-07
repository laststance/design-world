import { useEffectEvent, useLayoutEffect, useRef } from 'react'
import type {
  ChangeEvent,
  HTMLAttributes,
  ReactElement,
  RefObject,
} from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  BOX_CLASS,
  BOX_INPUT_CLASS,
  EDITOR_BOX_CLASS,
  EDITOR_CLASS,
  ERROR_MARK_CLASS,
} from './class-names.ts'
import type { ColumnDefinition } from './columns.ts'
import { leaveEdit, setDraft } from './grid-edit.ts'
import type { Editing, GridUpdate } from './grid-state.ts'
import { CATEGORIES } from './records.ts'

/** The id of the sentence that says why a value was refused, which a refused editor is described by. */
export const STATUS_ID = 'data-grid-status'

/** What {@link CellEditor} draws. */
interface CellEditorProps {
  /** The edit in progress: what the editor holds and why it was refused, if it was. */
  readonly editing: Editing
  /** The edited column, which says which editor opens. */
  readonly column: ColumnDefinition
  /** The name of the edited record's item, which names the editor for a screen reader. */
  readonly itemName: string
  /** Hands the grid a change. */
  readonly update: (update: GridUpdate) => void
}

/** What the three editors share. */
interface FieldProps {
  readonly editing: Editing
  readonly label: string
  readonly update: (update: GridUpdate) => void
}

/** The keyboard a phone shows for a field. */
type InputMode = HTMLAttributes<HTMLInputElement>['inputMode']

/**
 * Takes the focus when an editor opens, and selects what the cell held so that typing replaces it; an editor opened by a
 * typed character puts the caret after that character instead.
 *
 * @param editing - The edit in progress.
 * @returns The ref to give the editor's element.
 */
function useFocusOnOpen<
  FieldElement extends HTMLInputElement | HTMLSelectElement,
>(editing: Editing): RefObject<FieldElement | null> {
  const ref = useRef<FieldElement>(null)
  const open = useEffectEvent((): void => {
    const element = ref.current
    element?.focus({ preventScroll: true })
    // Only a field of text has words to select or a caret to place
    if (!(element instanceof HTMLInputElement) || element.type !== 'text') {
      return
    }
    // A typed character that opened the editor keeps the caret after it, and a plain opening selects the whole value
    if (editing.isSeeded) {
      element.setSelectionRange(element.value.length, element.value.length)
      return
    }
    element.select()
  })
  // The editor takes the focus once, as it opens, and never again while the reader types
  useLayoutEffect(() => {
    open()
  }, [])
  return ref
}

/**
 * Gives the keyboard a phone shows for a column's field: digits for a quantity, digits and a point for a price.
 *
 * @param columnId - The edited column.
 * @returns The `inputmode` of the field.
 */
function inputModeOf(columnId: ColumnDefinition['id']): InputMode {
  // A quantity is whole, and a price has a decimal point; the rest is text
  if (columnId === 'quantity') {
    return 'numeric'
  }
  return columnId === 'price' ? 'decimal' : 'text'
}

/**
 * Gives the props that a field and a list share: the name, the refusal in `aria-invalid` and in the description, the
 * look, and the two events that hand the grid the draft and the loss of the focus.
 *
 * @param editing - The edit in progress.
 * @param label - The editor's name for a screen reader.
 * @param update - Hands the grid a change.
 * @returns The props to spread on the field or the list.
 */
function fieldPropsOf(
  editing: Editing,
  label: string,
  update: (update: GridUpdate) => void,
): {
  readonly 'aria-describedby': string | undefined
  readonly 'aria-invalid': true | undefined
  readonly 'aria-label': string
  readonly className: string
  readonly 'data-editor': string
  readonly 'data-invalid': string | undefined
  readonly onBlur: () => void
  readonly onChange: (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => void
} {
  const isRefused = editing.error !== null
  return {
    'aria-describedby': isRefused ? STATUS_ID : undefined,
    'aria-invalid': isRefused ? true : undefined,
    'aria-label': label,
    className: EDITOR_CLASS,
    'data-editor': '',
    'data-invalid': isRefused ? '' : undefined,
    onBlur: (): void => {
      update(leaveEdit)
    },
    onChange: (event): void => {
      const { value } = event.currentTarget
      update((state) => setDraft(state, value))
    },
  }
}

/**
 * The field of an item, a note, a shelf, a quantity or a price: a text field, with a keyboard of digits on a phone for
 * the two numbers.
 *
 * @param props - The edit, the field's name, how to hand the grid a change and the keyboard of a phone.
 * @returns The field, and the mark that says a value was refused.
 */
function FieldEditor({
  editing,
  label,
  update,
  inputMode,
}: FieldProps & { readonly inputMode: InputMode }): ReactElement {
  const ref = useFocusOnOpen<HTMLInputElement>(editing)
  return (
    <>
      <input
        {...fieldPropsOf(editing, label, update)}
        autoComplete="off"
        inputMode={inputMode}
        ref={ref}
        spellCheck={false}
        type="text"
        value={String(editing.draft)}
      />
      {editing.error === null ? null : (
        <span className={ERROR_MARK_CLASS}>Not allowed</span>
      )}
    </>
  )
}

/**
 * The choice of a category: a native list, which the keyboard changes with the arrow keys while the editor is open.
 *
 * @param props - The edit, the list's name and how to hand the grid a change.
 * @returns The list.
 */
function ChoiceEditor({ editing, label, update }: FieldProps): ReactElement {
  const ref = useFocusOnOpen<HTMLSelectElement>(editing)
  return (
    <select
      {...fieldPropsOf(editing, label, update)}
      ref={ref}
      value={String(editing.draft)}
    >
      {CATEGORIES.map((category) => (
        <option key={category} value={category}>
          {category}
        </option>
      ))}
    </select>
  )
}

/**
 * The check box of In stock: the whole cell is the target, and Space turns it over while the editor is open.
 *
 * @param props - The edit, the box's name and how to hand the grid a change.
 * @returns The box and its words.
 */
function BoxEditor({ editing, label, update }: FieldProps): ReactElement {
  const ref = useFocusOnOpen<HTMLInputElement>(editing)
  const isChecked = editing.draft === true
  return (
    <div className={EDITOR_BOX_CLASS}>
      <input
        aria-label={label}
        checked={isChecked}
        className={BOX_INPUT_CLASS}
        data-editor=""
        onBlur={(): void => {
          update(leaveEdit)
        }}
        onChange={(event): void => {
          const { checked } = event.currentTarget
          update((state) => setDraft(state, checked))
        }}
        ref={ref}
        type="checkbox"
      />
      <span
        aria-hidden="true"
        className={BOX_CLASS}
        data-checked={isChecked ? '' : undefined}
      >
        {isChecked ? <CheckIcon className="size-3.5" /> : null}
      </span>
      <span aria-hidden="true">{isChecked ? 'Yes' : 'No'}</span>
    </div>
  )
}

/**
 * The editor that opens in a cell: a text field for an item, a note and a shelf, a field with a number keyboard for a
 * quantity and a price, a list for a category and a check box for In stock. It fills the cell, takes the focus as it
 * opens, and hands every change of its draft, and its loss of the focus, to the grid. The keys that end the edit (Enter,
 * F2, Tab and Escape) are the grid's, since a key of the editor reaches the grid first.
 *
 * A cell that is being edited draws it in place of its words.
 *
 * @param props - The edit, the column, the record's item name and how to hand the grid a change.
 * @returns The editor of the column's kind.
 *
 * @example
 * ```tsx
 * <CellEditor column={column} editing={editing} itemName="Brass hinge" update={update} />
 * ```
 */
export function CellEditor({
  editing,
  column,
  itemName,
  update,
}: CellEditorProps): ReactElement {
  const label = `${column.title} of ${itemName}`
  // Each kind of column opens the editor of its own kind
  switch (column.editor) {
    case 'choice':
      return <ChoiceEditor editing={editing} label={label} update={update} />
    case 'checkbox':
      return <BoxEditor editing={editing} label={label} update={update} />
    default:
      return (
        <FieldEditor
          editing={editing}
          inputMode={inputModeOf(column.id)}
          label={label}
          update={update}
        />
      )
  }
}
