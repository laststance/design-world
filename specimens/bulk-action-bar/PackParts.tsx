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
import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  ACTION_CLASS,
  CHECKBOX_CLASS,
  COUNT_CLASS,
  DANGER_ACTION_CLASS,
  EMPTY_CLASS,
  FLOATING_BAR_ACTIONS_CLASS,
  FLOATING_BAR_CELL_CLASS,
  FLOATING_BAR_NOTE_CLASS,
  FLOATING_BAR_WORDS_CLASS,
  MARK_CLASS,
  LIST_BUTTON_CLASS,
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
  PACK_LEAD_CLASS,
  PACK_NAME_CLASS,
  PACK_PAGE_CLASS,
  PACK_ROW_CLASS,
  PACK_SWAP_ACTIONS_CLASS,
  PACK_SWAP_COUNT_CLASS,
  PACK_SWAP_NOTE_CLASS,
  PACK_SWAP_TEXT_CLASS,
  PACK_TAG_CLASS,
  PACK_TEXT_BUTTON_CLASS,
} from './pack-class-names.ts'
import { CopyIcon, CrossIcon, DashIcon, TrashIcon } from './pack-icons.tsx'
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
          <span {...props}>
            {state.indeterminate ? (
              <DashIcon />
            ) : (
              <CheckIcon className="size-3.5" />
            )}
          </span>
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
  /**
   * Whether the shelf stands on a line of its own, as wide as the row, below 768 px: the row that swaps keeps two lines
   * there in both its states, so that its height never changes. From 768 px the shelf stands beside the search.
   */
  readonly isShelfBelow?: boolean
}

/**
 * The search field and the shelf filter of a list's toolbar. Typing narrows the rows at once and the shelf narrows them to
 * one source; the field says in words what it is for.
 *
 * The toolbar swap and the smart select draw them in the swap row, the floating bar, the sticky header in the toolbar.
 *
 * @param props - The list's state, its dispatcher and whether the shelf stands on a line of its own below 768 px.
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
  isShelfBelow = false,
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
        className={`${PACK_FIELD_CLASS} ${NATIVE_SELECT_CLASS} shrink-0 ${isShelfBelow ? 'w-full md:w-32' : 'w-32'}`}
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
  /**
   * Whether the two actions are icons below 768 px (a copy mark and a bin, 44 px each), where a header has one line and no
   * room for the words; the words stay as the buttons' names and show from 768 px. Not by default.
   */
  readonly isCompact?: boolean
  /** Whether the words of the delete question are drawn by the caller and only the two buttons here; not by default. */
  readonly isTextApart?: boolean
}

/** The words of the delete question for the ticked packs. */
interface DeleteWords {
  /** The question: `Delete 3 packs?`. */
  readonly question: string
  /** The label of the button that confirms: `Delete 2`, the packs that will go. */
  readonly confirmLabel: string
  /** What the delete will do, or what it will leave alone. */
  readonly note: string
}

/**
 * Writes the delete question for the ticked packs: how many it asks about, how many will go and what it leaves alone.
 *
 * {@link SelectionActions} and {@link SwapRowText} write the question from it, so that the words and the buttons agree.
 *
 * @param state - The list's state.
 * @returns The question, the label of the confirming button and the note.
 *
 * @example
 * ```ts
 * deleteWordsOf(state).question // => 'Delete 3 packs?'
 * ```
 */
function deleteWordsOf(state: PackState): DeleteWords {
  const count = state.selectedIds.length
  const locked = lockedInSelection(state)
  return {
    question: `Delete ${packsIn(count)}?`,
    confirmLabel: `Delete ${String(count - locked)}`,
    note:
      locked === 0
        ? `This takes ${packsIn(count)} out of the list.`
        : `${packsIn(locked)} locked will be skipped.`,
  }
}

/**
 * The actions that apply to every ticked pack: Copy to… and Delete with the count in the verb ("Delete 3 packs"). Delete
 * asks a second question in place, with the focus on the safe answer, and the question says how many locked packs the
 * delete will leave alone. The focus returns to Delete when the question is put away.
 *
 * Every variant puts it where its bar, its header or its inspector keeps the actions, but the floating bar, whose
 * answers share a cell with the actions they replace ({@link FloatingBarActions}).
 *
 * @param props - The list's state, its dispatcher, whether the actions are icons below 768 px and whether the question's
 *   words are drawn elsewhere.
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
  isCompact = false,
  isTextApart = false,
}: SelectionActionsProps): ReactElement {
  const count = state.selectedIds.length
  const { isConfirmingDelete } = state
  const { deleteRef, cancelRef } = useDeleteQuestionFocus(isConfirmingDelete)
  // The question stands where the actions were
  if (isConfirmingDelete) {
    const words = deleteWordsOf(state)
    return (
      <DeleteQuestion
        cancelRef={cancelRef}
        confirmLabel={words.confirmLabel}
        isTextApart={isTextApart}
        note={words.note}
        onCancel={() => {
          dispatch({ type: 'cancelDelete' })
        }}
        onConfirm={() => {
          dispatch({ type: 'confirmDelete' })
        }}
        question={words.question}
      />
    )
  }
  // An icon below 768 px keeps the words as the button's name, hidden from the eye
  const iconClass = isCompact ? 'max-md:w-11 max-md:px-0' : ''
  const wordsClass = isCompact ? 'max-md:sr-only tabular-nums' : 'tabular-nums'
  return (
    <>
      <button
        className={`${ACTION_CLASS} ${iconClass}`}
        onClick={() => {
          dispatch({ type: 'copy' })
        }}
        type="button"
      >
        {isCompact ? <CopyIcon className="size-5 md:hidden" /> : null}
        <span className={wordsClass}>Copy to…</span>
      </button>
      <button
        className={`${DANGER_ACTION_CLASS} ${iconClass}`}
        onClick={() => {
          dispatch({ type: 'askDelete' })
        }}
        ref={deleteRef}
        type="button"
      >
        {isCompact ? <TrashIcon className="size-5 md:hidden" /> : null}
        <span className={wordsClass}>Delete {packsIn(count)}</span>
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
  /**
   * Whether the button is a cross below 768 px and the word Clear with the Esc hint from there, where a header has one
   * line and no room for the words; not by default. The word stays as the button's name.
   */
  readonly isCompact?: boolean
  /** Classes that place the button in its row, such as an auto margin. */
  readonly className?: string
}

/**
 * The button that unticks everything and so takes the bar, or swaps the toolbar back. It is a cross with a name where the
 * row is narrow, and the word Clear with the key it answers to where there is room.
 *
 * The toolbar swap, the floating bar and the smart select use the cross, the inspector the word, and the sticky header
 * the cross below 768 px and the word from there.
 *
 * @param props - The dispatcher, whether to draw the cross, whether it is a cross on a phone only and where it stands.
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
  isCompact = false,
  className = '',
}: ClearButtonProps): ReactElement {
  // A button that is a cross below 768 px takes the look of an action there, and the text button's from there
  const faceClass = isCompact
    ? `${PACK_TEXT_BUTTON_CLASS} max-md:w-11 max-md:justify-center max-md:border max-md:border-white/20 max-md:bg-white/5 max-md:px-0 max-md:no-underline`
    : PACK_TEXT_BUTTON_CLASS
  return (
    <button
      aria-label={isIcon ? 'Clear selection' : undefined}
      className={`${isIcon ? `${ACTION_CLASS} min-w-11` : faceClass} ${className}`}
      onClick={() => {
        dispatch({ type: 'clear' })
      }}
      type="button"
    >
      {isIcon ? <CrossIcon /> : null}
      {isCompact ? <CrossIcon className="size-4 md:hidden" /> : null}
      {isIcon ? null : (
        <span className={isCompact ? 'max-md:sr-only' : undefined}>Clear</span>
      )}
      {isIcon ? null : (
        <span
          className={`${PACK_KEY_HINT_CLASS} ${isCompact ? 'max-md:hidden' : ''}`}
        >
          Esc
        </span>
      )}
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
 * back. The button never drops under the sentence: a sentence longer than the room takes a second line beside it, and on
 * a touch screen the button is as tall as two lines, so that the list under it does not move whatever the last move said.
 * A screen reader hears each change of the selection here.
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
    <div className="flex items-center justify-between gap-2">
      <p
        className="min-h-5 min-w-0 text-sm text-neutral-300 tabular-nums"
        role="status"
      >
        {state.message}
      </p>
      <button
        className={LIST_BUTTON_CLASS}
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
 * The words of the floating bar, in a block of a control's height where the count stands: the count, or, while Delete
 * asks, its question over what the delete will do. The answers take the actions' places (Delete, then Cancel where
 * Delete stood, as {@link FloatingBarActions} draws them) and the cross keeps its own, so a press on Delete moves no
 * control of the bar and a second press there answers Cancel (#1079).
 *
 * The floating bar draws it first in its bar.
 *
 * @param props - The list's state.
 * @returns The block of words.
 *
 * @example
 * ```tsx
 * <FloatingBarWords state={state} />
 * ```
 */
export function FloatingBarWords({ state }: StateOnlyProps): ReactElement {
  // While Delete asks, its question and what it will do take the count's place
  if (state.isConfirmingDelete) {
    const words = deleteWordsOf(state)
    return (
      <div className={FLOATING_BAR_WORDS_CLASS}>
        <p className={COUNT_CLASS}>{words.question}</p>
        <p className={FLOATING_BAR_NOTE_CLASS}>{words.note}</p>
      </div>
    )
  }
  return (
    <div className={FLOATING_BAR_WORDS_CLASS}>
      <p className={COUNT_CLASS}>{state.selectedIds.length} selected</p>
    </div>
  )
}

/**
 * The actions of the floating bar in two cells, each holding an action and the answer that takes its place while
 * Delete asks: Copy to… and the Delete that confirms, then Delete with the count in the verb and Cancel. The one of a
 * pair not shown is `invisible`, so that each cell keeps the width of the wider of its pair whichever shows: Cancel
 * covers every point that Delete covered, and a second press anywhere Delete stood answers Cancel (#1079). The focus
 * moves as {@link SelectionActions} moves it: to Cancel when Delete asks, and back to Delete when the question goes.
 *
 * The floating bar draws it between its words ({@link FloatingBarWords}) and its cross.
 *
 * @param props - The list's state and its dispatcher.
 * @returns The two cells.
 *
 * @example
 * ```tsx
 * <FloatingBarActions dispatch={dispatch} state={state} />
 * ```
 */
export function FloatingBarActions({
  state,
  dispatch,
}: SelectionActionsProps): ReactElement {
  const { isConfirmingDelete } = state
  const { deleteRef, cancelRef } = useDeleteQuestionFocus(isConfirmingDelete)
  const words = deleteWordsOf(state)
  // While Delete asks, the answers show and the actions keep their room unseen; at rest, the other way round
  const actionLook = isConfirmingDelete ? 'invisible' : ''
  const answerLook = isConfirmingDelete ? '' : 'invisible'
  return (
    <div className={FLOATING_BAR_ACTIONS_CLASS}>
      <div className={FLOATING_BAR_CELL_CLASS}>
        <button
          className={`${ACTION_CLASS} ${actionLook}`}
          onClick={() => {
            dispatch({ type: 'copy' })
          }}
          type="button"
        >
          <span className="tabular-nums">Copy to…</span>
        </button>
        <button
          className={`${DANGER_ACTION_CLASS} ${answerLook}`}
          onClick={() => {
            dispatch({ type: 'confirmDelete' })
          }}
          type="button"
        >
          {words.confirmLabel}
        </button>
      </div>
      <div className={FLOATING_BAR_CELL_CLASS}>
        <button
          className={`${DANGER_ACTION_CLASS} ${actionLook}`}
          onClick={() => {
            dispatch({ type: 'askDelete' })
          }}
          ref={deleteRef}
          type="button"
        >
          <span className="tabular-nums">
            Delete {packsIn(state.selectedIds.length)}
          </span>
        </button>
        <button
          className={`${ACTION_CLASS} ${answerLook}`}
          onClick={() => {
            dispatch({ type: 'cancelDelete' })
          }}
          ref={cancelRef}
          type="button"
        >
          Cancel
        </button>
      </div>
    </div>
  )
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
function FilterContext({ state }: StateOnlyProps): ReactElement | null {
  const context = filterContextOf(state)
  return context === null || state.isConfirmingDelete ? null : (
    <span className={PACK_CONTEXT_CHIP_CLASS} title={`In ${context}`}>
      In {context}
    </span>
  )
}

/**
 * The words of Delete's question in a header row whose buttons take the actions' places (Delete, then Cancel where
 * Delete stood, as {@link SelectionActions} draws them with `isTextApart`): the question and what the delete will do.
 * From 768 px they stand in the row before the buttons; below it the buttons keep the row's end, where the icons were,
 * and the words take a line of their own under the row, so that a second press where Delete stood answers Cancel
 * (#657).
 *
 * The sticky header draws it in place of its count while Delete asks.
 *
 * @param props - The list's state.
 * @returns The words, or nothing while Delete asks nothing.
 *
 * @example
 * ```tsx
 * <HeaderDeleteWords state={state} />
 * ```
 */
export function HeaderDeleteWords({
  state,
}: StateOnlyProps): ReactElement | null {
  // Only a question has words of its own; the count stands there otherwise
  if (!state.isConfirmingDelete) {
    return null
  }
  const words = deleteWordsOf(state)
  return (
    <>
      {/* Below 768 px an empty part of the row keeps the buttons at its end */}
      <span aria-hidden="true" className="flex-1 md:hidden" />
      <div className="flex min-w-0 flex-col max-md:order-last max-md:basis-full max-md:px-1 md:flex-1">
        <p className={PACK_SWAP_COUNT_CLASS}>{words.question}</p>
        <p className={PACK_SWAP_NOTE_CLASS}>{words.note}</p>
      </div>
    </>
  )
}

/** What {@link SwapRowText} draws. */
interface SwapRowTextProps extends StateOnlyProps {
  /** Whether the chip that names the search is drawn beside the count; it is by default. */
  readonly isContextShown?: boolean
}

/**
 * The words of the swapped row, in a block of the row's own height: the count, with the chip that names its search under
 * it on a phone and beside it from 768 px, or the delete question with its note under it. The block is as tall as a
 * control (40 px, 44 on a touch screen), so that the row's first line has the height the search had.
 *
 * The toolbar swap and the smart select draw it where the search was.
 *
 * @param props - The list's state and whether the chip is drawn (not while a banner says the same).
 * @returns The block.
 *
 * @example
 * ```tsx
 * <SwapRowText state={state} />
 * ```
 */
export function SwapRowText({
  state,
  isContextShown = true,
}: SwapRowTextProps): ReactElement {
  // The question and what it will do take the place of the count
  if (state.isConfirmingDelete) {
    const words = deleteWordsOf(state)
    return (
      <div className={`${PACK_SWAP_TEXT_CLASS} md:flex-col`}>
        <p className={PACK_SWAP_COUNT_CLASS}>{words.question}</p>
        <p className={PACK_SWAP_NOTE_CLASS}>{words.note}</p>
      </div>
    )
  }
  return (
    <div
      className={`${PACK_SWAP_TEXT_CLASS} md:flex-row md:items-center md:gap-2`}
    >
      <p className={PACK_SWAP_COUNT_CLASS}>
        {state.selectedIds.length} selected
      </p>
      {isContextShown ? <FilterContext state={state} /> : null}
    </div>
  )
}

/**
 * The actions of the swapped row: Copy to… and Delete with the count in the verb, or the delete question's two buttons,
 * and the cross that clears. Below 768 px they stand on the row's second line, as wide as the row, where the search's
 * shelf stood; from 768 px they stand in the one line.
 *
 * The toolbar swap and the smart select draw it after {@link SwapRowText}.
 *
 * @param props - The list's state and its dispatcher.
 * @returns The actions.
 *
 * @example
 * ```tsx
 * <SwapRowActions dispatch={dispatch} state={state} />
 * ```
 */
export function SwapRowActions({
  state,
  dispatch,
}: SelectionActionsProps): ReactElement {
  return (
    <div className={PACK_SWAP_ACTIONS_CLASS}>
      <SelectionActions dispatch={dispatch} isTextApart state={state} />
      <ClearButton className="ml-auto" dispatch={dispatch} isIcon />
    </div>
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

/** What {@link PackPageFrame} lays out. */
interface PackPageFrameProps {
  /** The page's one `h1`: what the specimen lists. */
  readonly title: string
  /** The sentence under the title: what to try and with which input. */
  readonly lead: string
  /** Whether the end of the page keeps room for a bar that floats over it; not by default. */
  readonly hasFloatingBar?: boolean
  /** The live part, then the key of named states. */
  readonly children: ReactNode
}

/**
 * The frame of a bulk-selection page: a column with the title, one sentence under it and what the page holds. The
 * sentence is 16 px, at most 38 rem wide and 8 px under the title, so that a line of it has about 70 characters at any
 * width of the window; the picker page that the other pickers share set it in 14 px across the whole column, 130
 * characters a line, with 4 px under the title.
 *
 * Every page of the six variants stands in it, the parcel list's too.
 *
 * @param props - The title, the sentence, whether the end keeps room for a floating bar and the content.
 * @returns The page.
 *
 * @example
 * ```tsx
 * <PackPageFrame lead="Tick a pack." title="Template packs">{list}</PackPageFrame>
 * ```
 */
export function PackPageFrame({
  title,
  lead,
  hasFloatingBar = false,
  children,
}: PackPageFrameProps): ReactElement {
  return (
    <div className={`${PACK_PAGE_CLASS} ${hasFloatingBar ? 'pb-44' : 'pb-8'}`}>
      <header className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-neutral-50">{title}</h1>
        <p data-specimen-intro className={PACK_LEAD_CLASS}>
          {lead}
        </p>
      </header>
      {children}
    </div>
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
  /** The sentence under the States heading; the one of the variants with check boxes by default. */
  readonly intro?: string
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
 * @param props - The title, the sentence, the states, the sentence of the key, whether a bar floats and the live part.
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
  intro = PACK_STATES_INTRO,
  hasFloatingBar = false,
  children,
}: PackPageProps): ReactElement {
  return (
    <PackPageFrame hasFloatingBar={hasFloatingBar} lead={lead} title={title}>
      {children}
      <StateKeyList intro={intro} states={states} />
    </PackPageFrame>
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
