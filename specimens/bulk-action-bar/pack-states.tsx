import type { ReactElement, ReactNode } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  ACTION_CLASS,
  BAR_NOTE_CLASS,
  COUNT_CLASS,
  DANGER_ACTION_CLASS,
  EMPTY_CLASS,
  PAIRED_CELL_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_PANEL_CLASS,
  SAMPLE_REMOVE_CLASS,
} from './class-names.ts'
import {
  PACK_KEY_HINT_CLASS,
  PACK_META_CLASS,
  PACK_NAME_CLASS,
  PACK_SAMPLE_CLEAR_CLASS,
  PACK_TAG_CLASS,
  PACK_UNDERLINED_CLASS,
} from './pack-class-names.ts'
import { CopyIcon, CrossIcon, TrashIcon } from './pack-icons.tsx'
import { SampleAction, SampleCheckbox } from './StateKey.tsx'

/** The sentence under the States heading of the four bulk-selection variants that have check boxes. */
export const PACK_STATES_INTRO =
  'Every state of the list, its check boxes and its actions, held still and named. Use the list above to see each one as it happens.'

/** The sentence under the States heading of the inspector, which has no check box: it names the list and its panel. */
export const INSPECTOR_STATES_INTRO =
  'Every state of the list and its panel, held still and named. Use the list above to see each one as it happens.'

/** The face of a field of the toolbar in a sample: a bordered box with its words. */
const SAMPLE_FIELD_CLASS =
  'inline-flex h-10 items-center rounded-md border border-white/20 bg-neutral-900 px-3 text-sm text-neutral-300'

/** The face of a row in a sample. */
const SAMPLE_ROW_CLASS =
  'flex min-h-14 items-center gap-3 rounded-md border border-l-2 border-white/10 border-l-transparent px-2'

/** What {@link SampleRow} draws. */
interface SampleRowProps {
  /** Whether the row is ticked: a white edge, a lighter fill and a tick. */
  readonly isSelected?: boolean
  /** Whether the check box is out of sight, as it is until the pointer is on the row. */
  readonly isCheckHidden?: boolean
  /** What stands at the end of the row, such as a tag. */
  readonly children?: ReactNode
}

/**
 * A row of the list pinned in one state, for the state key.
 *
 * @param props - Whether the row is ticked, whether its check box is hidden and what ends it.
 * @returns The sample row.
 */
function SampleRow({
  isSelected = false,
  isCheckHidden = false,
  children,
}: SampleRowProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_ROW_CLASS} ${isSelected ? 'border-l-white bg-white/10' : ''}`}
    >
      <span className="flex w-10 shrink-0 justify-center">
        {isCheckHidden ? (
          <span className="size-5 rounded border border-dashed border-white/25" />
        ) : (
          <SampleCheckbox
            mark={isSelected ? 'tick' : undefined}
            pinned={isSelected ? 'checked' : 'rest'}
          />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={PACK_NAME_CLASS}>Oak timeline</span>
        <span className={PACK_META_CLASS}>Alder shelf · Linked</span>
      </span>
      {children}
    </div>
  )
}

/**
 * The states of the check boxes, which four of the variants have: the toolbar swap, the floating bar, the sticky header and
 * the smart select. The inspector has no check box, and names none of them.
 */
const CHECK_BOX_STATES: readonly NamedState[] = [
  {
    id: 'checkbox-rest',
    name: 'Check box at rest',
    description: 'An empty box: the pack is not ticked.',
    sample: <SampleCheckbox pinned="rest" />,
  },
  {
    id: 'checkbox-hover',
    name: 'Check box hover',
    description:
      'The pointer is over the box: its border turns white. A touch screen has no hover.',
    sample: <SampleCheckbox pinned="hover" />,
  },
  {
    id: 'checkbox-focus',
    name: 'Check box focus',
    description:
      'The keyboard is on the box: a white outline stands off it, and Space ticks it.',
    sample: <SampleCheckbox pinned="focus" />,
  },
  {
    id: 'checkbox-checked',
    name: 'Ticked pack',
    description:
      'A ticked box is white with a tick, and its row is lighter with a white edge, so that the state is never colour alone.',
    sample: <SampleRow isSelected />,
  },
  {
    id: 'checkbox-mixed',
    name: 'Mixed master box',
    description:
      'The master box shows a dash while only some of the shown packs are ticked, and ticks every shown pack when it is pressed.',
    sample: <SampleCheckbox mark="dash" pinned="checked" />,
  },
]

/** The states of the actions, which every one of the variants has: hover, focus and press. */
const ACTION_STATES: readonly NamedState[] = [
  {
    id: 'action-hover',
    name: 'Action hover',
    description: 'The pointer is over an action: it turns lighter.',
    sample: <SampleAction label="Copy to…" pinned="hover" />,
  },
  {
    id: 'action-focus',
    name: 'Action focus',
    description: 'The keyboard is on an action: a white outline stands off it.',
    sample: <SampleAction label="Copy to…" pinned="focus" />,
  },
  {
    id: 'action-press',
    name: 'Action press',
    description:
      'A mouse button or a finger is down on an action: it turns a little darker.',
    sample: <SampleAction label="Copy to…" pinned="press" />,
  },
]

/** The names of the four packs the several-selected panel's samples list. */
const SELECTED_NAMES: readonly string[] = [
  'Oak timeline',
  'Pebble budget',
  'Quill snippets',
  'Sage handbook',
]

/**
 * The list of the four selected packs in a sample panel, each with its cross, as the live panel lists them.
 *
 * The samples of the panel with several packs and of its question draw it.
 *
 * @returns The list.
 *
 * @example
 * ```tsx
 * <SampleSelectedPacks />
 * ```
 */
function SampleSelectedPacks(): ReactElement {
  return (
    <ul className="flex flex-col">
      {SELECTED_NAMES.map((name) => (
        <li
          className="flex items-center justify-between gap-2 py-1 text-sm text-neutral-100"
          key={name}
        >
          {name}
          <span className={SAMPLE_REMOVE_CLASS}>
            <CrossIcon className="size-3.5" />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** What {@link SampleAnswerCell} draws. */
interface SampleAnswerCellProps {
  /** The action that the answer replaces while Delete asks, held unseen to keep its room. */
  readonly action: ReactElement
  /** The answer: the Delete that confirms, or Cancel. */
  readonly answer: ReactElement
}

/**
 * An answer of Delete's question held still in the cell it shares with the action it replaces, as the live panel draws
 * it ({@link PAIRED_CELL_CLASS}): as wide as the wider of the two, the action unseen. Drawn as wide as its words, Cancel
 * stood beside a Clear that the live panel keeps under it.
 *
 * The inspector's sample of the question draws its two answers so.
 *
 * @param props - The action and the answer that takes its place.
 * @returns The cell.
 *
 * @example
 * ```tsx
 * <SampleAnswerCell action={<SampleAction label="Copy to…" pinned="rest" />} answer={<SampleAction isDanger label="Delete 4" pinned="rest" />} />
 * ```
 */
function SampleAnswerCell({
  action,
  answer,
}: SampleAnswerCellProps): ReactElement {
  return (
    <span className={PAIRED_CELL_CLASS}>
      <span className="invisible">{action}</span>
      {answer}
    </span>
  )
}

/** What {@link SamplePanel} draws. */
interface SamplePanelProps {
  /** The panel's heading: the pack's name, how many are selected, or Delete's question, which takes its place. */
  readonly title: string
  /** Whether the panel is the sheet at the foot of a phone's window, which has a shadow over the list. */
  readonly isSheet?: boolean
  /** What stands under the heading. */
  readonly children: ReactNode
}

/**
 * The inspector's panel held still: its heading, and what the state puts under it, in the box of the live panel.
 *
 * The panel samples of the inspector's key draw it.
 *
 * @param props - The heading, whether it is the phone's sheet and the panel's content.
 * @returns The sample panel.
 *
 * @example
 * ```tsx
 * <SamplePanel title="Oak timeline"><p>Alder shelf · Linked</p></SamplePanel>
 * ```
 */
function SamplePanel({
  title,
  isSheet = false,
  children,
}: SamplePanelProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_PANEL_CLASS} ${isSheet ? 'shadow-[0_8px_32px_rgb(0_0_0/0.7)]' : ''}`}
    >
      <p className={COUNT_CLASS}>{title}</p>
      {children}
    </div>
  )
}

/**
 * The actions a panel holds, held still: Copy to…, the Delete that names its count and the word Clear with the key it
 * answers to, as the live panel draws them.
 *
 * @param props - The words of the Delete button.
 * @returns The row of actions.
 *
 * @example
 * ```tsx
 * <SamplePanelActions deleteLabel="Delete 1 pack" />
 * ```
 */
function SamplePanelActions({
  deleteLabel,
}: {
  /** The words of the Delete button: `Delete 4 packs`. */
  readonly deleteLabel: string
}): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SampleAction label="Copy to…" pinned="rest" />
      <SampleAction isDanger label={deleteLabel} pinned="rest" />
      <span className={PACK_SAMPLE_CLEAR_CLASS}>
        Clear
        <span className={PACK_KEY_HINT_CLASS}>Esc</span>
      </span>
    </div>
  )
}

/**
 * The state of a locked pack in the selection, drawn with the row the variant has (with a check box, or without).
 *
 * @param row - The sample row, selected, with the tag that says it is locked.
 * @returns The named state.
 */
function lockedState(row: ReactElement): NamedState {
  return {
    id: 'locked-skipped',
    name: 'Locked pack skipped',
    description:
      'A locked pack can be selected, and Delete says in words that it will be left alone; the count on the button is of the packs that go.',
    sample: (
      <div className="flex flex-col gap-2">
        {row}
        <p className={BAR_NOTE_CLASS}>1 pack locked will be skipped.</p>
      </div>
    ),
  }
}

/** The state of the empty list, which every one of the variants has. */
const EMPTY_LIST_STATE: NamedState = {
  id: 'no-match',
  name: 'Empty list',
  description:
    'A search that matches nothing, or a list every pack of which was deleted, gives way to a dashed box that says so.',
  sample: <p className={EMPTY_CLASS}>No packs match.</p>,
}

/**
 * The question that Delete asks in the swapped row and the sticky header, whose words stand apart: Delete, then Cancel
 * where Delete stood. The floating bar's key draws the same picture in its own words
 * ({@link FLOATING_DELETE_ASKS_STATE}).
 */
const SWAPPED_DELETE_ASKS_STATE: NamedState = {
  id: 'delete-asks',
  name: 'Delete asks again',
  description:
    'Delete turns the row into a question with Delete and Cancel, Cancel where Delete stood, and the focus goes to Cancel, the safe answer.',
  sample: (
    <div className={SAMPLE_BAR_CLASS}>
      <p className={COUNT_CLASS}>Delete 3 packs?</p>
      <SampleAction isDanger label="Delete 3" pinned="rest" />
      <SampleAction label="Cancel" pinned="rest" />
    </div>
  ),
}

/**
 * The question that Delete asks in the floating bar: the swapped row's picture, Delete then Cancel, in words of the
 * bar, whose question takes the count's place, whose answers take the actions' cells and whose cross stays where it
 * was (#1079).
 */
const FLOATING_DELETE_ASKS_STATE: NamedState = {
  ...SWAPPED_DELETE_ASKS_STATE,
  description:
    'Delete turns the bar into a question with Delete and Cancel, Cancel where Delete stood and the cross where it was, and the focus goes to Cancel, the safe answer.',
}

/**
 * Lists the states that the four variants with check boxes have in common, with the question their Delete asks.
 *
 * @param deleteAsks - The question's state: in a bar, or in the swapped row or the sticky header.
 * @returns The states.
 */
function sharedStates(deleteAsks: NamedState): readonly NamedState[] {
  return [
    ...CHECK_BOX_STATES,
    ...ACTION_STATES,
    deleteAsks,
    lockedState(
      <SampleRow isSelected>
        <span className={PACK_TAG_CLASS}>Locked</span>
      </SampleRow>,
    ),
    EMPTY_LIST_STATE,
  ]
}

/** A sample of the swapped row: the master box, the count, the actions and the cross. */
function SampleSwappedRow(): ReactElement {
  return (
    <div className={`${SAMPLE_BAR_CLASS} pl-2`}>
      <SampleCheckbox mark="dash" pinned="checked" />
      <p className={COUNT_CLASS}>3 selected</p>
      <SampleAction label="Copy to…" pinned="rest" />
      <SampleAction isDanger label="Delete 3 packs" pinned="rest" />
    </div>
  )
}

/** The states of the toolbar swap: the shared ones, and the toolbar, the swapped row and the chip. */
export const TOOLBAR_SWAP_STATES: readonly NamedState[] = [
  {
    id: 'toolbar-rest',
    name: 'Toolbar at rest',
    description:
      'The master box, the search and the shelf stand in a row of the same height the swapped row will have.',
    sample: (
      <div className="flex items-center gap-2">
        <SampleCheckbox pinned="rest" />
        <span className={SAMPLE_FIELD_CLASS}>Search packs…</span>
      </div>
    ),
  },
  {
    id: 'toolbar-swapped',
    name: 'Swapped row',
    description:
      'Ticking one pack swaps the search for the count and the actions in the same row, at the same height: two lines below 768 px, the search over the shelf and then the count over the actions, and one line from there, so that the list does not move.',
    sample: <SampleSwappedRow />,
  },
  {
    id: 'context-chip',
    name: 'Context chip',
    description:
      'While the search is hidden, a chip names the search and the shelf that the count belongs to.',
    sample: (
      <span className="rounded-full border border-white/20 px-2 py-px text-xs leading-4 text-neutral-200">
        In "oak" on Alder shelf
      </span>
    ),
  },
  ...sharedStates(SWAPPED_DELETE_ASKS_STATE),
]

/**
 * The states of a row's check box in the variants whose rows hide it at rest, until the pointer or the keyboard is on the
 * row: the floating bar, and the sticky header while nothing is ticked. A key that drew the box at rest beside a list that
 * hides it told a reader with a mouse the opposite of what the list showed (#1028).
 */
const HIDDEN_CHECK_BOX_STATES: readonly NamedState[] = [
  {
    id: 'check-hidden',
    name: 'Check box out of sight',
    description:
      'With nothing ticked, a row shows no check box until the pointer is on it or the keyboard is inside it. A touch screen shows them all.',
    sample: <SampleRow isCheckHidden />,
  },
  {
    id: 'check-shown',
    name: 'Check box under the pointer',
    description:
      'The pointer is on a row: its check box fades in, and the row keeps its height and its width.',
    sample: <SampleRow />,
  },
]

/**
 * A sample of the sticky header while packs are ticked, in its one line as a phone draws it: the master box, the count,
 * and Copy to…, Delete and Clear as icons with the live buttons' own faces. The shared sample of the swapped row stood on
 * two lines in the key's column with no Clear, where the live header holds one line with Clear (the review of the slice,
 * slice-dr-2).
 *
 * @returns The sample header.
 *
 * @example
 * ```tsx
 * <SampleTickedHeader />
 * ```
 */
function SampleTickedHeader(): ReactElement {
  return (
    <div className="flex min-h-14 items-center gap-2 rounded-lg border border-white/10 bg-neutral-950 px-2 py-1">
      <SampleCheckbox mark="dash" pinned="checked" />
      <p className={COUNT_CLASS}>3 selected</p>
      <span className={`${ACTION_CLASS} w-11 px-0`}>
        <CopyIcon />
      </span>
      <span className={`${DANGER_ACTION_CLASS} w-11 px-0`}>
        <TrashIcon />
      </span>
      <span className={`${ACTION_CLASS} w-11 px-0`}>
        <CrossIcon />
      </span>
    </div>
  )
}

/** The states of the floating bar: the shared ones, the hidden box, the bar and the key. */
export const FLOATING_BAR_STATES: readonly NamedState[] = [
  ...HIDDEN_CHECK_BOX_STATES,
  {
    id: 'floating-bar',
    name: 'Floating bar',
    description:
      'Ticking a pack makes a bar rise at the bottom centre with the count, the actions and a cross, and the end of the list keeps room for it.',
    sample: (
      <div className={SAMPLE_BAR_CLASS}>
        <p className={COUNT_CLASS}>5 selected</p>
        <SampleAction label="Copy to…" pinned="rest" />
        <SampleAction isDanger label="Delete 5 packs" pinned="rest" />
      </div>
    ),
  },
  {
    id: 'x-key',
    name: 'The x key',
    description:
      'While the pointer is on a row, or the keyboard is on one, the x key ticks or unticks it.',
    sample: (
      <kbd className="inline-flex size-9 items-center justify-center rounded-md border border-white/30 bg-neutral-800 text-sm text-neutral-50">
        x
      </kbd>
    ),
  },
  ...sharedStates(FLOATING_DELETE_ASKS_STATE),
]

/**
 * The states of the sticky header: the shared ones, the header at rest, the header while packs are ticked and the rows'
 * boxes, which stay out of sight until the pointer or the keyboard is on a row while nothing is ticked.
 */
export const STICKY_HEADER_STATES: readonly NamedState[] = [
  {
    id: 'header-rest',
    name: 'Header at rest',
    description:
      'A row of the table stays at the top of the list: the master box, the sort button and the count of packs. The search above it never changes.',
    sample: (
      <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-neutral-950 px-2 py-2">
        <SampleCheckbox pinned="rest" />
        <span className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-neutral-200 uppercase">
          Name
          <ArrowIcon className="size-3.5" direction="down" />
        </span>
        <span className="ml-auto text-xs text-neutral-300">24 packs</span>
      </div>
    ),
  },
  {
    id: 'header-ticked',
    name: 'Header while ticked',
    description:
      'The same row becomes the count and the actions, in the same one line and the same height. Below 768 px Copy to…, Delete and Clear are icons that keep their words as their names, as drawn here. The check boxes of the rows stay in sight.',
    sample: <SampleTickedHeader />,
  },
  ...HIDDEN_CHECK_BOX_STATES,
  ...sharedStates(SWAPPED_DELETE_ASKS_STATE),
]

/** A row of the inspector's list in a sample: no check box, a pack's name and its shelf, with the state held by classes. */
function SampleOptionRow({
  stateClass = '',
  children,
}: {
  /** The classes that hold the row's state: the edge, the fill or the outline. */
  readonly stateClass?: string
  /** What ends the row, such as a tag. */
  readonly children?: ReactNode
}): ReactElement {
  return (
    <div className={`${SAMPLE_ROW_CLASS} ${stateClass}`}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={PACK_NAME_CLASS}>Oak timeline</span>
        <span className={PACK_META_CLASS}>Alder shelf · Linked</span>
      </span>
      {children}
    </div>
  )
}

/**
 * The states of the inspector. It has no check box: a pack is selected by a click, a click with a modifier, the keyboard
 * or a tap with the switch on, and the panel says what the selection is. So it names the states of a row and of the panel,
 * and none of a check box.
 */
export const INSPECTOR_STATES: readonly NamedState[] = [
  {
    id: 'option-hover',
    name: 'Row under the pointer',
    description:
      'The pointer is over a row: it turns a little lighter. A touch screen has no hover.',
    sample: <SampleOptionRow stateClass="bg-white/5" />,
  },
  {
    id: 'option-focus',
    name: 'Row focus',
    description:
      'The keyboard is on a row: a white outline runs inside it. The arrows move it, and Space adds or removes the row.',
    sample: (
      <SampleOptionRow stateClass="outline-2 -outline-offset-2 outline-white" />
    ),
  },
  {
    id: 'option-selected',
    name: 'Selected row',
    description:
      'A selected row is lighter and has a white edge, so that the state is never colour alone. A click selects it alone.',
    sample: <SampleOptionRow stateClass="border-l-white bg-white/10" />,
  },
  {
    id: 'modifier-click',
    name: 'Click with a modifier',
    description:
      'Ctrl or Command with a click adds or removes one pack, and Shift with a click extends a range from the last pack.',
    sample: (
      <span className="inline-flex items-center gap-1 text-sm text-neutral-100">
        <kbd className="rounded-md border border-white/30 bg-neutral-800 px-2 py-1">
          Ctrl
        </kbd>
        +
        <span className="rounded-md border border-white/30 px-2 py-1">
          click
        </span>
      </span>
    ),
  },
  {
    id: 'tap-adds',
    name: 'Tap adds to the selection',
    description:
      'A switch under the list makes a plain tap add or remove one pack, for a screen with no Ctrl, Command or Shift key.',
    sample: (
      <span className="inline-flex h-10 items-center rounded-md border border-white bg-white px-3 text-sm text-neutral-950">
        Tap adds to selection
      </span>
    ),
  },
  {
    id: 'inspector-none',
    name: 'Panel with nothing selected',
    description:
      'The panel says Nothing selected and how to select. It stands beside the list from 768 px and under the list, as a sheet at the foot of the window, below.',
    sample: (
      <div className={SAMPLE_PANEL_CLASS}>
        <p className={PACK_NAME_CLASS}>Nothing selected</p>
        <p className={PACK_META_CLASS}>
          Select a pack to see what it is. Hold Ctrl or Command, or Shift, to
          select more.
        </p>
      </div>
    ),
  },
  {
    id: 'inspector-one',
    name: 'Panel with one pack',
    description:
      'The panel shows the pack: its name, its shelf and its link, with Copy to…, Delete 1 pack and Clear under them.',
    sample: (
      <SamplePanel title="Oak timeline">
        <p className={PACK_META_CLASS}>Alder shelf · Linked</p>
        <SamplePanelActions deleteLabel="Delete 1 pack" />
      </SamplePanel>
    ),
  },
  {
    id: 'inspector-several',
    name: 'Panel with several',
    description:
      'With two or more packs selected, the panel says how many, lists them with a cross each, and holds the actions.',
    sample: (
      <SamplePanel title="4 packs selected">
        <p className={PACK_META_CLASS}>Across all shelves</p>
        <SampleSelectedPacks />
        <SamplePanelActions deleteLabel="Delete 4 packs" />
      </SamplePanel>
    ),
  },
  {
    id: 'inspector-delete-asks',
    name: 'Delete asks again',
    description:
      "Delete turns the panel's heading into a question and its actions into Delete and Cancel, Cancel where Delete stood, and the focus goes to Cancel, the safe answer.",
    sample: (
      <SamplePanel title="Delete 4 packs?">
        {/* Pebble budget, one of the four, is locked: the live question says so, and its Delete leaves it out */}
        <p className={PACK_META_CLASS}>1 pack locked will be skipped.</p>
        <SampleSelectedPacks />
        <div className="flex flex-wrap items-center gap-2">
          <SampleAnswerCell
            action={<SampleAction label="Copy to…" pinned="rest" />}
            answer={<SampleAction isDanger label="Delete 3" pinned="rest" />}
          />
          <SampleAnswerCell
            action={
              <SampleAction isDanger label="Delete 4 packs" pinned="rest" />
            }
            answer={<SampleAction label="Cancel" pinned="focus" />}
          />
          <span className={PACK_SAMPLE_CLEAR_CLASS}>
            Clear
            <span className={PACK_KEY_HINT_CLASS}>Esc</span>
          </span>
        </div>
      </SamplePanel>
    ),
  },
  {
    id: 'inspector-sheet',
    name: 'Panel as a sheet on a phone',
    description:
      'Below 768 px the panel stays at the foot of the window, over the list, so that the result of a tap is where the finger is. It is at most half the window high.',
    sample: (
      <SamplePanel isSheet title="Oak timeline">
        <p className={PACK_META_CLASS}>Alder shelf · Linked</p>
        <SamplePanelActions deleteLabel="Delete 1 pack" />
      </SamplePanel>
    ),
  },
  {
    id: 'context-menu',
    name: 'Context menu',
    description:
      'A right-click, a long press or Shift+F10 on a row opens the actions at that row; a row that was not selected is selected first.',
    sample: (
      <div className="flex w-full flex-col rounded-xl border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100">
        <span className="px-3 py-1.5">Copy 4 to…</span>
        <span className="px-3 py-1.5 text-rose-300">Delete 4 packs</span>
      </div>
    ),
  },
  ...ACTION_STATES,
  lockedState(
    <SampleOptionRow stateClass="border-l-white bg-white/10">
      <span className={PACK_TAG_CLASS}>Locked</span>
    </SampleOptionRow>,
  ),
  EMPTY_LIST_STATE,
]

/** The states of the smart select: the shared ones, the swapped row, the menu and the banner. */
export const SMART_SELECT_STATES: readonly NamedState[] = [
  {
    id: 'scope-menu',
    name: 'Scope menu',
    description:
      'The arrow beside the master box opens a menu that selects all shown packs, none, or the packs of one state or one shelf, with a count beside each.',
    sample: (
      <div className="flex w-full flex-col rounded-xl border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100">
        <span className="px-3 py-1.5">
          All visible <span className="float-right text-neutral-300">24</span>
        </span>
        <span className="px-3 py-1.5">
          Broken link <span className="float-right text-neutral-300">3</span>
        </span>
      </div>
    ),
  },
  {
    id: 'scope-off',
    name: 'Scope with no packs',
    description:
      'A scope with no packs in it is off, and its count says 0, so that nothing is ticked by mistake.',
    sample: (
      <span className="px-3 py-1.5 text-sm text-neutral-400">
        Not linked <span className="pl-6">0</span>
      </span>
    ),
  },
  {
    id: 'banner',
    name: 'Banner after a filtered select',
    description:
      'When a search hides packs and every shown pack is ticked, a line says so and offers to tick all of them, so that nobody thinks they ticked more than they did.',
    sample: (
      <div className="flex flex-col gap-1 rounded-lg border border-white/20 bg-neutral-800 px-3 py-2 text-sm text-neutral-50">
        <span>All 6 packs in this view are selected.</span>
        <span className={PACK_UNDERLINED_CLASS}>Select all 24 packs</span>
      </div>
    ),
  },
  {
    id: 'swapped-row',
    name: 'Swapped row',
    description:
      'As in the toolbar swap, the search row becomes the count and the actions, with the arrow still beside the master box.',
    sample: <SampleSwappedRow />,
  },
  ...sharedStates(SWAPPED_DELETE_ASKS_STATE),
]
