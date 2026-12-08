import { Dialog } from '@base-ui/react/dialog'
import { useEffect, useRef, useState } from 'react'
import type { ActionDispatch, ReactElement, RefObject } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import {
  COLOR_BUTTON_CLASS,
  DOT_CLASS,
  DOT_SHAPE_CLASS,
  MANAGER_ACTIONS_CLASS,
  MANAGER_BACKDROP_CLASS,
  MANAGER_CLASS,
  MANAGER_COUNT_CLASS,
  MANAGER_DANGER_BUTTON_CLASS,
  MANAGER_EDIT_FIELD_CLASS,
  MANAGER_FIELD_CLASS,
  MANAGER_INFO_CLASS,
  MANAGER_ROW_CLASS,
} from './category-class-names.ts'
import {
  CATEGORY_COLORS,
  CATEGORY_NAME_MAX,
  entriesIn,
} from './category-model.ts'
import type {
  Category,
  CategoryAction,
  CategoryColor,
  CategoryState,
} from './category-model.ts'

/** The dispatcher the manager's parts call. */
type CategoryDispatch = ActionDispatch<[action: CategoryAction]>

/** What {@link CategoryManager} draws. */
interface CategoryManagerProps {
  /** Whether the manager is open. */
  readonly isOpen: boolean
  /** Called when the manager asks to open or close. */
  readonly onOpenChange: (isOpen: boolean) => void
  /** The categories. */
  readonly state: CategoryState
  /** Moves the categories on. */
  readonly dispatch: CategoryDispatch
}

/** What one row of the manager takes. */
interface RowProps {
  /** The category the row shows. */
  readonly category: Category
  /** The categories, for the name of the default one. */
  readonly state: CategoryState
  /** Moves the categories on. */
  readonly dispatch: CategoryDispatch
}

/** What a row is doing: showing its category, being renamed or recoloured, or asking before it deletes. */
type RowMode = 'view' | 'edit' | 'confirm'

/**
 * A row in its resting mode: the dot, the name, how many entries the category holds, and the buttons that rename it and
 * delete it. The default category has no delete button, since the default cannot go.
 *
 * @param props - The category and the callbacks that change the row's mode.
 * @returns The row's content.
 */
function ViewRow({
  category,
  onEdit,
  onDelete,
  editRef,
}: {
  readonly category: Category
  readonly onEdit: () => void
  readonly onDelete: () => void
  readonly editRef: RefObject<HTMLButtonElement | null>
}): ReactElement {
  return (
    <>
      <div className={MANAGER_INFO_CLASS}>
        <span
          aria-hidden="true"
          className={`${DOT_SHAPE_CLASS} ${DOT_CLASS[category.color]}`}
        />
        <span className="font-medium">{category.name}</span>
        <span className={MANAGER_COUNT_CLASS}>{entriesIn(category.count)}</span>
      </div>
      <div className={MANAGER_ACTIONS_CLASS}>
        <button
          aria-label={`Rename ${category.name}`}
          className={QUIET_BUTTON_CLASS}
          onClick={onEdit}
          ref={editRef}
          type="button"
        >
          Rename
        </button>
        {category.isDefault ? null : (
          <button
            aria-label={`Delete ${category.name}`}
            className={QUIET_BUTTON_CLASS}
            onClick={onDelete}
            type="button"
          >
            Delete
          </button>
        )}
      </div>
    </>
  )
}

/**
 * A row being renamed or recoloured: a text field, five colour buttons that each name their colour, Save and Cancel. Enter
 * saves and Escape cancels, and a name that cannot be used is refused with the reason in the dialog's live line.
 *
 * @param props - The category, the dispatcher and the callback that ends the editing.
 * @returns The row's content.
 */
function EditRow({
  category,
  dispatch,
  onDone,
}: {
  readonly category: Category
  readonly dispatch: CategoryDispatch
  readonly onDone: () => void
}): ReactElement {
  const [name, setName] = useState(category.name)
  const [color, setColor] = useState<CategoryColor>(category.color)
  const save = (): void => {
    dispatch({ type: 'edit', id: category.id, name, color })
    onDone()
  }
  return (
    <>
      <input
        aria-label={`New name for ${category.name}`}
        autoFocus
        className={MANAGER_EDIT_FIELD_CLASS}
        maxLength={CATEGORY_NAME_MAX}
        onChange={(event) => {
          setName(event.target.value)
        }}
        onKeyDown={(event) => {
          // Enter saves the row, and Escape puts the editing away without closing the manager
          if (event.key === 'Enter') {
            event.preventDefault()
            save()
          }
          // Escape puts the editing away, and the dialog stays open
          if (event.key === 'Escape') {
            event.stopPropagation()
            onDone()
          }
        }}
        value={name}
      />
      <div aria-label="Colour" className="flex items-center gap-6" role="group">
        {CATEGORY_COLORS.map((choice) => (
          <button
            aria-label={choice}
            aria-pressed={color === choice}
            className={`${COLOR_BUTTON_CLASS} ${DOT_CLASS[choice]}`}
            key={choice}
            onClick={() => {
              setColor(choice)
            }}
            type="button"
          />
        ))}
      </div>
      <div className={MANAGER_ACTIONS_CLASS}>
        <button className={QUIET_BUTTON_CLASS} onClick={save} type="button">
          Save
        </button>
        <button className={QUIET_BUTTON_CLASS} onClick={onDone} type="button">
          Cancel
        </button>
      </div>
    </>
  )
}

/**
 * A row asking before it deletes: it says what stays (the entries move to the default category) and offers Cancel, which
 * has the focus, and Delete.
 *
 * @param props - The category, the default category's name, the dispatcher and the callback that ends the question.
 * @returns The row's content.
 */
function ConfirmRow({
  category,
  fallbackName,
  dispatch,
  onDone,
}: {
  readonly category: Category
  readonly fallbackName: string
  readonly dispatch: CategoryDispatch
  readonly onDone: () => void
}): ReactElement {
  return (
    <>
      <p className="basis-full text-sm">
        <strong>{category.name}</strong> will be removed. Your entries stay:
        they move to <strong>{fallbackName}</strong>.
      </p>
      <button
        autoFocus
        className={QUIET_BUTTON_CLASS}
        onClick={onDone}
        type="button"
      >
        Cancel
      </button>
      <button
        className={MANAGER_DANGER_BUTTON_CLASS}
        onClick={() => {
          dispatch({ type: 'delete', id: category.id })
        }}
        type="button"
      >
        Delete {category.name}
      </button>
    </>
  )
}

/**
 * One row of the manager: it holds its mode (resting, being renamed, or asking before it deletes) and draws the part for
 * it. When it goes back to resting after being edited or asked, the focus returns to its Rename button.
 *
 * @param props - The category, the categories and the dispatcher.
 * @returns The row, as a list item.
 */
function ManagerRow({ category, state, dispatch }: RowProps): ReactElement {
  const [mode, setMode] = useState<RowMode>('view')
  const editRef = useRef<HTMLButtonElement>(null)
  const wasView = useRef(true)
  const fallback = state.categories.find((candidate) => candidate.isDefault)
  // Back to resting after a rename or a question: the focus goes to the Rename button the reader came from
  useEffect(() => {
    // The row just came back to resting
    if (mode === 'view' && !wasView.current) {
      editRef.current?.focus()
    }
    wasView.current = mode === 'view'
  }, [mode])
  const toView = (): void => {
    setMode('view')
  }
  return (
    <li className={MANAGER_ROW_CLASS}>
      {mode === 'edit' ? (
        <EditRow category={category} dispatch={dispatch} onDone={toView} />
      ) : null}
      {mode === 'confirm' ? (
        <ConfirmRow
          category={category}
          dispatch={dispatch}
          fallbackName={fallback?.name ?? 'the default'}
          onDone={toView}
        />
      ) : null}
      {mode === 'view' ? (
        <ViewRow
          category={category}
          editRef={editRef}
          onDelete={() => {
            setMode('confirm')
          }}
          onEdit={() => {
            setMode('edit')
          }}
        />
      ) : null}
    </li>
  )
}

/**
 * The category manager: a modal dialog that holds everything the picker's list does not. A field and an Add button create
 * a category (Enter adds too), and every category is a row that can be renamed, given another colour, or deleted after a
 * question that says its entries move to the default category. The default category has no delete button. A line at the
 * bottom says in words what the last move did or why a name was refused. Escape closes the dialog (or the row's editing
 * first), and the focus returns to the picker.
 *
 * The picker-footer variant opens it from the last row of its list.
 *
 * @param props - Whether it is open, the callback that opens and closes it, the categories and the dispatcher.
 * @returns The dialog.
 *
 * @example
 * ```tsx
 * <CategoryManager dispatch={dispatch} isOpen={isOpen} onOpenChange={setIsOpen} state={state} />
 * ```
 */
export function CategoryManager({
  isOpen,
  onOpenChange,
  state,
  dispatch,
}: CategoryManagerProps): ReactElement {
  const [newName, setNewName] = useState('')
  const add = (): void => {
    dispatch({ type: 'create', name: newName })
    setNewName('')
  }
  return (
    <Dialog.Root onOpenChange={onOpenChange} open={isOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className={MANAGER_BACKDROP_CLASS} />
        <Dialog.Popup className={MANAGER_CLASS} data-specimen-overlay="">
          <Dialog.Title className="text-lg font-semibold text-neutral-50">
            Manage categories
          </Dialog.Title>
          <Dialog.Description className="text-sm text-neutral-300">
            Add, rename, recolour or delete categories. Nothing you wrote is
            lost: deleting a category moves its entries to General.
          </Dialog.Description>
          <div className="flex gap-2">
            <input
              aria-label="New category name"
              className={MANAGER_FIELD_CLASS}
              maxLength={CATEGORY_NAME_MAX}
              onChange={(event) => {
                setNewName(event.target.value)
              }}
              onKeyDown={(event) => {
                // Enter adds the typed name
                if (event.key === 'Enter') {
                  event.preventDefault()
                  add()
                }
              }}
              placeholder="New category"
              value={newName}
            />
            <button className={QUIET_BUTTON_CLASS} onClick={add} type="button">
              Add
            </button>
          </div>
          <ul aria-label="Categories">
            {state.categories.map((category) => (
              <ManagerRow
                category={category}
                dispatch={dispatch}
                key={category.id}
                state={state}
              />
            ))}
          </ul>
          <p
            className="min-h-5 text-sm text-neutral-300 tabular-nums"
            role="status"
          >
            {state.message}
          </p>
          <Dialog.Close className={`${QUIET_BUTTON_CLASS} self-end`}>
            Done
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
