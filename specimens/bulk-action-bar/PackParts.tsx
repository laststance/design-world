import { Checkbox } from '@base-ui/react/checkbox'
import type {
  ActionDispatch,
  ComponentProps,
  KeyboardEvent,
  ReactElement,
  ReactNode,
} from 'react'

import {
  NATIVE_SELECT_ARROW_STYLE,
  NATIVE_SELECT_CLASS,
} from '../shared/native-select.ts'
import { PickerPage } from '../shared/PickerPage.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  ACTION_CLASS,
  CHECKBOX_CLASS,
  COUNT_CLASS,
  DANGER_CLASS,
  EMPTY_CLASS,
  MARK_CLASS,
  QUIET_BUTTON_CLASS,
} from './class-names.ts'
import { DeleteQuestion, useDeleteQuestionFocus } from './delete-question.tsx'
import {
  PACK_CHECK_CELL_CLASS,
  PACK_CHECK_HIDDEN_CLASS,
  PACK_CHECK_SHOWN_CLASS,
  PACK_CONTEXT_CHIP_CLASS,
  PACK_FIELD_CLASS,
  PACK_KEY_HINT_CLASS,
  PACK_LIST_CLASS,
  PACK_META_CLASS,
  PACK_NAME_CLASS,
  PACK_ROW_CLASS,
  PACK_TAG_CLASS,
  PACK_TEXT_BUTTON_CLASS,
} from './pack-class-names.ts'
import {
  filterContextOf,
  LINK_LABELS,
  lockedInSelection,
  packsIn,
  selectionLevelOf,
  visiblePacks,
  SOURCES,
} from './pack-model.ts'
import type { Pack, PackAction, PackState } from './pack-model.ts'
import { PACK_STATES_INTRO } from './pack-states.tsx'

/** The dispatcher every part of a list calls. */
export type PackDispatch = ActionDispatch<[action: PackAction]>

/** What {@link PackCheckbox} draws. */
interface PackCheckboxProps {
  /** The words that name the check box for assistive technology: `Select Oak timeline`. */
  readonly label: string
  /** Whether the check box is ticked. */
  readonly checked: boolean
  /** Whether the check box is mixed: some, not all, of what it stands for is ticked. */
  readonly indeterminate?: boolean
  /** Called when a press, a tap or the Space key turns the check box over; `true` when Shift was held, which asks for a range. */
  readonly onToggle: (isRange: boolean) => void
  /** The check box's element, which the page can give the focus to. */
  readonly ref?: ComponentProps<typeof Checkbox.Root>['ref']
}

/**
 * A check box of a list of packs: Base UI's, drawn as a small square with a tick, or a dash while the selection is mixed,
 * with a stretched `::after` that makes its target 48 px. It reports whether Shift was held, so that a Shift-press can
 * extend the selection to a range.
 *
 * Every row and every master check box of the five bulk-selection variants renders one.
 *
 * @param props - The label, the state, the callback and the ref.
 * @returns The check box.
 *
 * @example
 * ```tsx
 * <PackCheckbox checked={false} label="Select Oak timeline" onToggle={() => {}} />
 * ```
 */
function PackCheckbox({
  label,
  checked,
  indeterminate = false,
  onToggle,
  ref,
}: PackCheckboxProps): ReactElement {
  return (
    <Checkbox.Root
      aria-label={label}
      checked={checked}
      className={CHECKBOX_CLASS}
      indeterminate={indeterminate}
      onCheckedChange={(_checked, details) => {
        // A press or a key with Shift held asks for a range
        onToggle('shiftKey' in details.event && details.event.shiftKey === true)
      }}
      ref={ref}
    >
      <Checkbox.Indicator
        className={MARK_CLASS}
        render={(props, state) => (
          <span {...props}>{state.indeterminate ? '–' : '✓'}</span>
        )}
      />
    </Checkbox.Root>
  )
}

/** What {@link PackRow} draws. */
interface PackRowProps {
  /** The pack the row shows. */
  readonly pack: Pack
  /** Whether the pack is ticked. */
  readonly isSelected: boolean
  /** Whether the check box is always in sight (true), or only while the pointer or the keyboard is on the row (false). */
  readonly isCheckShown: boolean
  /** Moves the list on. */
  readonly dispatch: PackDispatch
  /** Called when the pointer enters (`true`) or leaves (`false`) the row, for the variant that lets a key act on the hovered row. */
  readonly onHover?: (isOver: boolean) => void
}

/**
 * A row of a list of packs: its check box, its name, the shelf and the link in words, and a tag while the pack is
 * locked. A ticked row (`data-selected`) is lighter and has a white edge.
 *
 * The toolbar swap, the floating bar, the sticky header and the smart select render one for every shown pack.
 *
 * @param props - The pack, whether it is ticked, whether its check box shows, the dispatcher and the hover callback.
 * @returns The row, as a list item.
 *
 * @example
 * ```tsx
 * <PackRow dispatch={dispatch} isCheckShown isSelected={false} pack={SAMPLE_PACKS[0]} />
 * ```
 */
function PackRow({
  pack,
  isSelected,
  isCheckShown,
  dispatch,
  onHover,
}: PackRowProps): ReactElement {
  return (
    <li
      className={PACK_ROW_CLASS}
      data-pack={pack.id}
      data-selected={isSelected ? '' : undefined}
      onPointerEnter={(event) => {
        // Only a mouse hovers: a finger or a pen leaves nothing to act on by key
        if (event.pointerType === 'mouse') {
          onHover?.(true)
        }
      }}
      onPointerLeave={() => {
        onHover?.(false)
      }}
    >
      <div
        className={`${PACK_CHECK_CELL_CLASS} ${isCheckShown || isSelected ? PACK_CHECK_SHOWN_CLASS : PACK_CHECK_HIDDEN_CLASS}`}
      >
        <PackCheckbox
          checked={isSelected}
          label={`Select ${pack.name}`}
          onToggle={(isRange) => {
            dispatch({ type: isRange ? 'range' : 'toggle', id: pack.id })
          }}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={PACK_NAME_CLASS}>{pack.name}</span>
        <span className={PACK_META_CLASS}>
          {sourceLabel(pack)} · {LINK_LABELS[pack.link]}
        </span>
      </div>
      {pack.isLocked ? <span className={PACK_TAG_CLASS}>Locked</span> : null}
    </li>
  )
}

/**
 * Writes the shelf of a pack in words.
 *
 * @param pack - The pack.
 * @returns The shelf's label, such as `Alder shelf`.
 *
 * @example
 * ```ts
 * sourceLabel(SAMPLE_PACKS[0]) // => 'Alder shelf'
 * ```
 */
export function sourceLabel(pack: Pack): string {
  return (
    SOURCES.find((source) => source.id === pack.source)?.label ?? pack.source
  )
}

/** What {@link PackSearchFields} draws. */
interface PackSearchFieldsProps {
  /** The list's state: the words in the search field and the shelf. */
  readonly state: PackState
  /** Moves the list on. */
  readonly dispatch: PackDispatch
}

/**
 * The search field and the shelf filter of a list's toolbar. Typing narrows the rows at once and the shelf narrows them to
 * one source; the field says in words what it is for.
 *
 * The toolbar swap and the smart select draw them in the swap row, the floating bar, the sticky header in the toolbar.
 *
 * @param props - The list's state and its dispatcher.
 * @returns The two fields.
 *
 * @example
 * ```tsx
 * <PackSearchFields dispatch={dispatch} state={state} />
 * ```
 */
export function PackSearchFields({
  state,
  dispatch,
}: PackSearchFieldsProps): ReactElement {
  return (
    <>
      <input
        aria-label="Search packs"
        className={`${PACK_FIELD_CLASS} min-w-36 flex-1`}
        onChange={(event) => {
          dispatch({ type: 'query', query: event.target.value })
        }}
        placeholder="Search packs…"
        type="search"
        value={state.query}
      />
      <select
        aria-label="Shelf"
        className={`${PACK_FIELD_CLASS} ${NATIVE_SELECT_CLASS} w-32 shrink-0`}
        onChange={(event) => {
          const choice = SOURCES.find(
            (source) => source.id === event.target.value,
          )
          dispatch({ type: 'source', source: choice?.id ?? 'all' })
        }}
        style={NATIVE_SELECT_ARROW_STYLE}
        value={state.sourceFilter}
      >
        <option value="all">All shelves</option>
        {SOURCES.map((source) => (
          <option key={source.id} value={source.id}>
            {source.label}
          </option>
        ))}
      </select>
    </>
  )
}

/** What {@link SelectionActions} draws. */
interface SelectionActionsProps {
  /** The list's state: what is ticked and whether a delete waits for its confirmation. */
  readonly state: PackState
  /** Moves the list on. */
  readonly dispatch: PackDispatch
}

/**
 * The actions that apply to every ticked pack: Copy to… and Delete with the count in the verb ("Delete 3 packs"). Delete
 * asks a second question in place, with the focus on the safe answer, and the question says how many locked packs the
 * delete will leave alone. The focus returns to Delete when the question is put away.
 *
 * Every variant puts it where its bar, its header or its inspector keeps the actions.
 *
 * @param props - The list's state and its dispatcher.
 * @returns The buttons, or the question that takes their place.
 *
 * @example
 * ```tsx
 * <SelectionActions dispatch={dispatch} state={state} />
 * ```
 */
export function SelectionActions({
  state,
  dispatch,
}: SelectionActionsProps): ReactElement {
  const count = state.selectedIds.length
  const locked = lockedInSelection(state)
  const { isConfirmingDelete } = state
  const { deleteRef, cancelRef } = useDeleteQuestionFocus(isConfirmingDelete)
  // The question stands where the actions were
  if (isConfirmingDelete) {
    return (
      <DeleteQuestion
        cancelRef={cancelRef}
        confirmLabel={`Delete ${String(count - locked)}`}
        note={
          locked === 0
            ? `This takes ${packsIn(count)} out of the list.`
            : `${packsIn(locked)} locked will be skipped.`
        }
        onCancel={() => {
          dispatch({ type: 'cancelDelete' })
        }}
        onConfirm={() => {
          dispatch({ type: 'confirmDelete' })
        }}
        question={`Delete ${packsIn(count)}?`}
      />
    )
  }
  return (
    <>
      <button
        className={ACTION_CLASS}
        onClick={() => {
          dispatch({ type: 'copy' })
        }}
        type="button"
      >
        Copy to…
      </button>
      <button
        className={`${ACTION_CLASS} ${DANGER_CLASS}`}
        onClick={() => {
          dispatch({ type: 'askDelete' })
        }}
        ref={deleteRef}
        type="button"
      >
        Delete {packsIn(count)}
      </button>
    </>
  )
}

/** What {@link ClearButton} draws. */
interface ClearButtonProps {
  /** Moves the list on. */
  readonly dispatch: PackDispatch
  /** Whether the button is a cross with no words (true), or the word Clear with the Esc hint (false). */
  readonly isIcon?: boolean
}

/**
 * The button that unticks everything and so takes the bar, or swaps the toolbar back. It is a cross with a name where the
 * row is narrow, and the word Clear with the key it answers to where there is room.
 *
 * The toolbar swap and the smart select use the cross, the floating bar and the sticky header the word.
 *
 * @param props - The dispatcher and whether to draw the cross.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <ClearButton dispatch={dispatch} />
 * ```
 */
export function ClearButton({
  dispatch,
  isIcon = false,
}: ClearButtonProps): ReactElement {
  return (
    <button
      aria-label={isIcon ? 'Clear selection' : undefined}
      className={isIcon ? `${ACTION_CLASS} min-w-11` : PACK_TEXT_BUTTON_CLASS}
      onClick={() => {
        dispatch({ type: 'clear' })
      }}
      type="button"
    >
      {isIcon ? '✕' : 'Clear'}
      {isIcon ? null : <span className={PACK_KEY_HINT_CLASS}>Esc</span>}
    </button>
  )
}

/** What {@link PackListMessage} draws. */
interface PackListMessageProps {
  /** The list's state: the sentence the last move left. */
  readonly state: PackState
  /** Moves the list on. */
  readonly dispatch: PackDispatch
}

/**
 * The line above the list: a live region that says what the last move did, and the button that brings the sample list
 * back. A screen reader hears each change of the selection here.
 *
 * Every variant draws it once.
 *
 * @param props - The list's state and its dispatcher.
 * @returns The line.
 *
 * @example
 * ```tsx
 * <PackListMessage dispatch={dispatch} state={state} />
 * ```
 */
export function PackListMessage({
  state,
  dispatch,
}: PackListMessageProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="min-h-5 text-sm text-neutral-300" role="status">
        {state.message}
      </p>
      <button
        className={QUIET_BUTTON_CLASS}
        onClick={() => {
          dispatch({ type: 'reset' })
        }}
        type="button"
      >
        Reset the list
      </button>
    </div>
  )
}

/** What {@link MasterCheckbox} draws. */
interface MasterCheckboxProps {
  /** The list's state: how much of what the list shows is ticked. */
  readonly state: PackState
  /** Moves the list on. */
  readonly dispatch: PackDispatch
  /** The check box's element, which the page can give the focus to. */
  readonly ref?: ComponentProps<typeof Checkbox.Root>['ref']
}

/**
 * The check box that stands for the whole list: empty, mixed or full for none, some and all of the shown packs, and a
 * press ticks every shown pack or none.
 *
 * The toolbar swap, the sticky header and the smart select draw it.
 *
 * @param props - The list's state, its dispatcher and the ref.
 * @returns The check box.
 *
 * @example
 * ```tsx
 * <MasterCheckbox dispatch={dispatch} state={state} />
 * ```
 */
export function MasterCheckbox({
  state,
  dispatch,
  ref,
}: MasterCheckboxProps): ReactElement {
  const level = selectionLevelOf(state)
  return (
    <span className={PACK_CHECK_CELL_CLASS}>
      <PackCheckbox
        checked={level === 'all'}
        indeterminate={level === 'some'}
        label="Select all packs"
        onToggle={() => {
          dispatch({ type: 'toggleAll' })
        }}
        ref={ref}
      />
    </span>
  )
}

/** What {@link SelectedCount} and {@link FilterContext} read. */
interface StateOnlyProps {
  /** The list's state. */
  readonly state: PackState
}

/**
 * The count of a swapped bar or header: "3 selected", or nothing while a delete is being asked, which has its own words.
 *
 * @param props - The list's state.
 * @returns The count, or nothing.
 *
 * @example
 * ```tsx
 * <SelectedCount state={state} />
 * ```
 */
export function SelectedCount({ state }: StateOnlyProps): ReactElement | null {
  return state.isConfirmingDelete ? null : (
    <p className={COUNT_CLASS}>{state.selectedIds.length} selected</p>
  )
}

/**
 * The chip that says which search and shelf the count belongs to while the toolbar is swapped, so that "12 selected" is
 * known to be of those rows.
 *
 * @param props - The list's state.
 * @returns The chip, or nothing while no search or shelf narrows the list.
 *
 * @example
 * ```tsx
 * <FilterContext state={state} />
 * ```
 */
export function FilterContext({ state }: StateOnlyProps): ReactElement | null {
  const context = filterContextOf(state)
  return context === null || state.isConfirmingDelete ? null : (
    <span className={PACK_CONTEXT_CHIP_CLASS}>In {context}</span>
  )
}

/**
 * The words that stand where no pack is shown: a search that matches nothing, or a list a delete emptied.
 *
 * @returns The box.
 *
 * @example
 * ```tsx
 * <NoPacks />
 * ```
 */
export function NoPacks(): ReactElement {
  return (
    <p className={EMPTY_CLASS}>
      No packs match. Change the search or the shelf, or reset the list.
    </p>
  )
}

/** What {@link PackPage} lays out. */
interface PackPageProps {
  /** The page's one `h1`: what the specimen lists. */
  readonly title: string
  /** The sentence under the title: what to try and with which input. */
  readonly lead: string
  /** The named states of the variant, shown under the live list. */
  readonly states: readonly NamedState[]
  /** Whether the end of the page keeps room for a bar that floats over it; not by default. */
  readonly hasFloatingBar?: boolean
  /** The live part: the section with the list. */
  readonly children: ReactNode
}

/**
 * The page of a bulk-selection variant: the title, the sentence, the live part and the key of named states, inside the
 * fake application's main area that the variant opens with the shared screen.
 *
 * Every one of the five variants renders it once.
 *
 * @param props - The title, the sentence, the states, whether a bar floats and the live part.
 * @returns The page's content.
 *
 * @example
 * ```tsx
 * <PackPage lead="Tick a pack." states={TOOLBAR_SWAP_STATES} title="Template packs">{list}</PackPage>
 * ```
 */
export function PackPage({
  title,
  lead,
  states,
  hasFloatingBar = false,
  children,
}: PackPageProps): ReactElement {
  return (
    <PickerPage hasFloatingBar={hasFloatingBar} lead={lead} title={title}>
      {children}
      <StateKeyList intro={PACK_STATES_INTRO} states={states} />
    </PickerPage>
  )
}

/** What {@link PackSection} holds. */
interface PackSectionProps {
  /** How many packs are ticked: while any is, the section is an open overlay, so that Escape is its own. */
  readonly count: number
  /** The key handler of the list. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  /** The message line, the bar or toolbar, and the list. */
  readonly children: ReactNode
}

/**
 * The section that holds a list of packs, its toolbar and its message line. While anything is ticked it is marked as an
 * open overlay, so that the first Escape puts away the selection and the next one leaves the specimen.
 *
 * Every one of the five variants renders it once.
 *
 * @param props - How many packs are ticked, the key handler and the content.
 * @returns The section.
 *
 * @example
 * ```tsx
 * <PackSection count={0} onKeyDown={onKeyDown}>{list}</PackSection>
 * ```
 */
export function PackSection({
  count,
  onKeyDown,
  children,
}: PackSectionProps): ReactElement {
  return (
    <section
      className="flex max-w-3xl flex-col gap-2"
      data-open={count > 0 ? '' : undefined}
      data-specimen-overlay=""
      onKeyDown={onKeyDown}
    >
      {children}
    </section>
  )
}

/** What {@link PackRows} draws. */
interface PackRowsProps {
  /** The list's state. */
  readonly state: PackState
  /** Moves the list on. */
  readonly dispatch: PackDispatch
  /** Whether every row's check box is always in sight. */
  readonly isCheckShown: boolean
  /** Called when the pointer enters or leaves a row. */
  readonly onHover?: (id: string, isOver: boolean) => void
}

/**
 * The rows of the list: one {@link PackRow} for every shown pack, or the words that say none is shown.
 *
 * The toolbar swap, the floating bar, the sticky header and the smart select draw it.
 *
 * @param props - The state, the dispatcher, whether the boxes show and the hover callback.
 * @returns The list, or the box that says it is empty.
 *
 * @example
 * ```tsx
 * <PackRows dispatch={dispatch} isCheckShown state={state} />
 * ```
 */
export function PackRows({
  state,
  dispatch,
  isCheckShown,
  onHover,
}: PackRowsProps): ReactElement {
  const packs = visiblePacks(state)
  // Nothing to list: the words say so
  if (packs.length === 0) {
    return <NoPacks />
  }
  return (
    <ul aria-label="Packs" className={PACK_LIST_CLASS}>
      {packs.map((pack) => (
        <PackRow
          dispatch={dispatch}
          isCheckShown={isCheckShown}
          isSelected={state.selectedIds.includes(pack.id)}
          key={pack.id}
          onHover={(isOver) => {
            onHover?.(pack.id, isOver)
          }}
          pack={pack}
        />
      ))}
    </ul>
  )
}
