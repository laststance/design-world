import { Menu } from '@base-ui/react/menu'
import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { StatusLine } from '../shared/OpenerList.tsx'
import {
  MENU_MARK_CLASS,
  MENU_POPUP_CLASS,
  MENU_SEPARATOR_CLASS,
} from '../shared/popup-class-names.ts'
import {
  ArrowIcon,
  CheckIcon,
  ChevronDownIcon,
} from '../shared/popup-icons.tsx'
import { QUIET_SIZED_BUTTON_CLASS } from '../shared/sized-button-class-names.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { FileFact } from './FileFact.tsx'
import {
  FILE_AGE_CELL_CLASS,
  FILE_AGE_FIGURE_CLASS,
  FILE_FACTS_CLASS,
  FILE_KEY_CLASS,
  FILE_LIST_CLASS,
  FILE_OTHER_CLASS,
  FILE_ROW_CLASS,
  FILE_SIZE_CELL_CLASS,
  FILE_SIZE_FIGURE_CLASS,
  SORT_ITEM_CLASS,
  TOOLBAR_CLASS,
  VALUE_CLASS,
} from './sort-class-names.ts'
import {
  DIRECTIONS,
  SORT_KEYS,
  editedPartsOf,
  initialSortState,
  isSortDirection,
  isSortKeyId,
  keyLabelOf,
  sizePartsOf,
  sortReducer,
  sortedRows,
} from './sort-model.ts'
import { SortStates } from './SortStates.tsx'

/** The gap between the button and its menu, in pixels. */
const MENU_GAP_PX = 6

/** What {@link ChoiceGroup} draws. */
interface ChoiceGroupProps<Id extends string> {
  /** The words a screen reader hears for the group, which the eye does not need: a thin line splits the groups. */
  readonly groupLabel: string
  /** The choices of the group, in order. */
  readonly choices: readonly { readonly id: Id; readonly label: string }[]
  /** The id of the choice in force, which carries the check. */
  readonly value: Id
  /** Tells whether what the group reported is the id of a choice; the group reports a plain string. */
  readonly isChoice: (value: unknown) => value is Id
  /** Called with the id of the choice that was made. */
  readonly onChoose: (id: Id) => void
}

/**
 * One group of exclusive choices of the sort menu: a radio group whose items each have a place for the check. The key
 * group and the direction group are both drawn with it, so that the two answer alike.
 *
 * {@link SortMenu} draws it twice inside its popup, with a separator between.
 *
 * @param props - The group's label, its choices, the choice in force, the guard for its ids and the handler.
 * @returns The group.
 *
 * @example
 * ```tsx
 * <ChoiceGroup choices={SORT_KEYS} groupLabel="Sort key" isChoice={isSortKeyId} onChoose={choose} value="size" />
 * ```
 */
function ChoiceGroup<Id extends string>({
  groupLabel,
  choices,
  value,
  isChoice,
  onChoose,
}: ChoiceGroupProps<Id>): ReactElement {
  return (
    <Menu.Group>
      <Menu.GroupLabel className="sr-only">{groupLabel}</Menu.GroupLabel>
      <Menu.RadioGroup
        onValueChange={(next) => {
          // The group reports its value untyped, so a value that is no choice of the group is ignored
          if (isChoice(next)) {
            onChoose(next)
          }
        }}
        value={value}
      >
        {choices.map((choice) => (
          <Menu.RadioItem
            className={SORT_ITEM_CLASS}
            key={choice.id}
            value={choice.id}
          >
            <span className={MENU_MARK_CLASS}>
              <Menu.RadioItemIndicator>
                <CheckIcon />
              </Menu.RadioItemIndicator>
            </span>
            {choice.label}
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
    </Menu.Group>
  )
}

/**
 * Pop-up button, Sort menu with key and direction: a button above a made-up list of ten files, labelled `Sort by:` and
 * the key now in force, with a small arrow for the direction. It opens one menu that answers two questions: three
 * keys, a thin line, and two directions, a check on one of each group. A choice moves its group's check, changes the
 * label and puts the list in the new order at once; the menu stays open so that both questions can be answered, and
 * Escape or a press outside closes it with focus back on the button. The arrow keys, Home, End and type-ahead are Base
 * UI's, and the menu is drawn inside the page's main area.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `pop-up-button--sort-key-direction`.
 *
 * @param props - The state the specimen starts in: `open` starts with the menu open, as the still shows it.
 * @returns The fake application with the sort button, the list and the key of states.
 *
 * @example
 * ```tsx
 * <SortMenu initialState="open" />
 * ```
 */
export default function SortMenu({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(sortReducer, undefined, initialSortState)
  // The element inside the main area that the menu is drawn into
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  const [isMenuOpen, setIsMenuOpen] = useState(initialState === 'open')
  const rows = sortedRows(state.key, state.direction)

  return (
    <AppScreen>
      <div className="contents" ref={setPopupHost}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-4 md:px-8 md:py-6">
          <div className={TOOLBAR_CLASS}>
            <h1 className="mr-auto text-xl font-semibold text-neutral-50">
              Garden files
            </h1>
            <Menu.Root
              onOpenChange={setIsMenuOpen}
              // The menu opens once the page's main area is there to hold it
              open={isMenuOpen && popupHost !== null}
            >
              <Menu.Trigger
                className={`${QUIET_SIZED_BUTTON_CLASS} min-w-48 whitespace-nowrap`}
                data-specimen-start=""
              >
                Sort by:{' '}
                <span className={VALUE_CLASS}>{keyLabelOf(state.key)}</span>
                <span className="sr-only">, {state.direction}</span>
                <ArrowIcon
                  className="size-3.5"
                  direction={state.direction === 'ascending' ? 'up' : 'down'}
                />
                <ChevronDownIcon />
              </Menu.Trigger>
              <Menu.Portal container={popupHost}>
                {/* Fixed to the window: a box that is absolute still stands where the wider window put it for one frame after
                    the window narrows, and a phone's browser zooms the page out to hold it (32px past the 342px window) */}
                <Menu.Positioner
                  align="end"
                  positionMethod="fixed"
                  sideOffset={MENU_GAP_PX}
                >
                  <Menu.Popup
                    className={MENU_POPUP_CLASS}
                    data-covers-by-design="the entry is the pop-up menu itself, and its open list lies over the file list it sorts"
                    data-specimen-overlay=""
                  >
                    <ChoiceGroup
                      choices={SORT_KEYS}
                      groupLabel="Sort key"
                      isChoice={isSortKeyId}
                      onChoose={(key) => {
                        dispatch({ type: 'key', key })
                      }}
                      value={state.key}
                    />
                    <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                    <ChoiceGroup
                      choices={DIRECTIONS}
                      groupLabel="Direction"
                      isChoice={isSortDirection}
                      onChoose={(direction) => {
                        dispatch({ type: 'direction', direction })
                      }}
                      value={state.direction}
                    />
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </div>
          <ul aria-label="Garden files" className={FILE_LIST_CLASS}>
            {rows.map((row) => (
              <li className={FILE_ROW_CLASS} key={row.id}>
                <span
                  className={
                    state.key === 'name' ? FILE_KEY_CLASS : 'text-neutral-100'
                  }
                >
                  {row.name}
                </span>
                <span className={FILE_FACTS_CLASS}>
                  <FileFact
                    cellClass={`${FILE_SIZE_CELL_CLASS} ${
                      state.key === 'size' ? FILE_KEY_CLASS : FILE_OTHER_CLASS
                    }`}
                    figureClass={FILE_SIZE_FIGURE_CLASS}
                    parts={sizePartsOf(row.sizeKb)}
                  />
                  <FileFact
                    cellClass={`${FILE_AGE_CELL_CLASS} ${
                      state.key === 'edited' ? FILE_KEY_CLASS : FILE_OTHER_CLASS
                    }`}
                    figureClass={FILE_AGE_FIGURE_CLASS}
                    parts={editedPartsOf(row.editedDaysAgo)}
                  />
                </span>
              </li>
            ))}
          </ul>
          <StatusLine label="Last choice" message={state.message} />
          <SortStates />
        </div>
      </div>
    </AppScreen>
  )
}
