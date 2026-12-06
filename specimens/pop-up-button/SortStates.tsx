import type { ReactElement } from 'react'

import {
  MENU_MARK_CLASS,
  PINNED_MENU_POPUP_CLASS,
  MENU_SEPARATOR_CLASS,
} from '../shared/popup-class-names.ts'
import {
  ArrowIcon,
  CheckIcon,
  ChevronDownIcon,
} from '../shared/popup-icons.tsx'
import { PINNED_SIZED_BUTTON_CLASS } from '../shared/sized-button-class-names.ts'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { FileFact } from './FileFact.tsx'
import {
  FILE_SIZE_CELL_CLASS,
  FILE_SIZE_FIGURE_CLASS,
  SAMPLE_BUTTON_CLASS,
  SAMPLE_ITEM_CLASS,
  SAMPLE_ITEM_HIGHLIGHTED_CLASS,
  SAMPLE_ROW_CLASS,
  VALUE_CLASS,
} from './sort-class-names.ts'
import {
  DIRECTIONS,
  SORT_KEYS,
  keyLabelOf,
  sizePartsOf,
  sortedRows,
} from './sort-model.ts'
import type { SortDirection, SortKeyId } from './sort-model.ts'

/** What {@link SampleButton} draws. */
interface SampleButtonProps {
  /** The key the label shows. */
  readonly sortKey: SortKeyId
  /** The direction the small arrow shows. */
  readonly direction: SortDirection
  /** The look held on the button. */
  readonly look: 'rest' | 'hover' | 'focus' | 'press'
}

/**
 * The sort button held still: its label with the key in the accent colour, the small arrow of the direction and the
 * chevron, in one pinned look. It is a picture inside the key, so nothing in it takes focus.
 *
 * {@link SortStates} draws one for the closed state and for the three looks of the pointer and the keyboard.
 *
 * @param props - The key, the direction and the look.
 * @returns The sample button.
 *
 * @example
 * ```tsx
 * <SampleButton direction="ascending" look="hover" sortKey="size" />
 * ```
 */
function SampleButton({
  sortKey,
  direction,
  look,
}: SampleButtonProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_BUTTON_CLASS} ${PINNED_SIZED_BUTTON_CLASS.quiet[look]}`}
    >
      Sort by: <span className={VALUE_CLASS}>{keyLabelOf(sortKey)}</span>
      <ArrowIcon
        className="size-3"
        direction={direction === 'ascending' ? 'up' : 'down'}
      />
      <ChevronDownIcon className="size-3" />
    </span>
  )
}

/** What {@link SampleMenu} draws. */
interface SampleMenuProps {
  /** The key that carries the check. */
  readonly sortKey: SortKeyId
  /** The direction that carries the check. */
  readonly direction: SortDirection
  /** The id of the item that has the pointer on it; none by default. */
  readonly highlighted?: SortKeyId | SortDirection
}

/**
 * The menu held still: three keys, a thin line, two directions, a check on one of each group, and optionally one item
 * with the pointer on it.
 *
 * {@link SortStates} draws it for the open menu and for the choices that move a check.
 *
 * @param props - Which items carry the checks and which one is lit.
 * @returns The sample menu.
 *
 * @example
 * ```tsx
 * <SampleMenu direction="ascending" sortKey="size" />
 * ```
 */
function SampleMenu({
  sortKey,
  direction,
  highlighted,
}: SampleMenuProps): ReactElement {
  const groups: readonly {
    readonly id: string
    readonly items: readonly { readonly id: string; readonly label: string }[]
    readonly checked: string
  }[] = [
    { id: 'keys', items: SORT_KEYS, checked: sortKey },
    { id: 'directions', items: DIRECTIONS, checked: direction },
  ]
  return (
    <div className={PINNED_MENU_POPUP_CLASS}>
      {groups.map((group, index) => (
        <div key={group.id}>
          {index === 0 ? null : <div className={MENU_SEPARATOR_CLASS} />}
          {group.items.map((item) => (
            <div
              className={
                item.id === highlighted
                  ? SAMPLE_ITEM_HIGHLIGHTED_CLASS
                  : SAMPLE_ITEM_CLASS
              }
              key={item.id}
            >
              <span className={MENU_MARK_CLASS}>
                {item.id === group.checked ? (
                  <CheckIcon className="size-3" />
                ) : null}
              </span>
              {item.label}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * The top three rows of the list as a sample shows them: a name and a size, in the order of a key and a direction.
 *
 * {@link SortStates} draws it for the reordered list.
 *
 * @param props - The key and the direction.
 * @returns The sample rows.
 *
 * @example
 * ```tsx
 * <SampleRows direction="descending" sortKey="size" />
 * ```
 */
function SampleRows({
  sortKey,
  direction,
}: {
  readonly sortKey: SortKeyId
  readonly direction: SortDirection
}): ReactElement {
  return (
    <div className="flex flex-col gap-1">
      {sortedRows(sortKey, direction)
        .slice(0, 3)
        .map((row) => (
          <p className={SAMPLE_ROW_CLASS} key={row.id}>
            <span>{row.name}</span>
            <FileFact
              cellClass={FILE_SIZE_CELL_CLASS}
              figureClass={FILE_SIZE_FIGURE_CLASS}
              parts={sizePartsOf(row.sizeKb)}
            />
          </p>
        ))}
    </div>
  )
}

/** The sentence under the States heading: what the key is of, and where the live menu is. */
const STATES_INTRO =
  'Each look of the sort button and its menu, held still and named. The button above is the live one: the list under it follows every choice.'

/** The states of the sort menu, named. The button and its menu are the real thing; here each look is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed: the value is in the label',
    description:
      'The key stands in the accent colour inside the label and a small arrow gives the direction, so that the current sort reads without opening anything.',
    sample: <SampleButton direction="ascending" look="rest" sortKey="size" />,
  },
  {
    id: 'open',
    name: 'Open',
    description:
      'One menu answers two questions: which key, and which direction. A thin line splits the two groups, and each group has one check.',
    sample: <SampleMenu direction="ascending" sortKey="size" />,
  },
  {
    id: 'highlighted',
    name: 'Item lit',
    description:
      'The arrow keys, a hovering mouse or a finger light one item, with an inset ring so that it is not colour alone.',
    sample: (
      <SampleMenu direction="ascending" highlighted="name" sortKey="size" />
    ),
  },
  {
    id: 'key-chosen',
    name: 'Key chosen: the check moves',
    description:
      'Choosing Name moves the check of the first group and changes the label. The menu stays open, so that the direction can be chosen next.',
    sample: <SampleMenu direction="ascending" sortKey="name" />,
  },
  {
    id: 'direction-chosen',
    name: 'Direction chosen: the check moves',
    description:
      'Choosing Descending moves the check of the second group and turns the small arrow in the label.',
    sample: <SampleMenu direction="descending" sortKey="size" />,
  },
  {
    id: 'reordered',
    name: 'List reordered',
    description:
      'The rows under the button take the new order at once, and the line under the list says it in words.',
    sample: <SampleRows direction="descending" sortKey="size" />,
  },
  {
    id: 'hover',
    name: 'Button hovered',
    description:
      'Under a mouse the button turns a step lighter. A touch screen has no hover.',
    sample: <SampleButton direction="ascending" look="hover" sortKey="size" />,
  },
  {
    id: 'focus',
    name: 'Button focused',
    description:
      'The keyboard is on the button: a white ring stands off it. Enter, Space and the Down arrow key open the menu.',
    sample: <SampleButton direction="ascending" look="focus" sortKey="size" />,
  },
  {
    id: 'press',
    name: 'Button pressed',
    description:
      'While it is held down the button is darker than it is under a mouse, with or without reduced motion.',
    sample: <SampleButton direction="ascending" look="press" sortKey="size" />,
  },
]

/**
 * The key of the sort menu's states, named, under the page's list.
 *
 * {@link SortMenu} draws it at the end of the page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <SortStates />
 * ```
 */
export function SortStates(): ReactElement {
  return <StateKeyList intro={STATES_INTRO} states={NAMED_STATES} />
}
