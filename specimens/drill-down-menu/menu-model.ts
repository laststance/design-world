import { countWords } from '../../lib/count-words.ts'
import { idForListKey } from '../shared/list-navigation.ts'

/** One row of the menu: a made-up supply of an art shop, or a group of them. */
interface MenuItem {
  /** The item's id, unique in the whole menu. */
  readonly id: string
  /** The words of the row. */
  readonly label: string
  /** Whether the row cannot be chosen or opened; it stays in the list, in words. */
  readonly isDisabled?: boolean
  /** The next level the row opens; none for an item that acts when it is chosen. */
  readonly children?: readonly MenuItem[]
}

/** The title of the first level. */
const ROOT_TITLE = 'Studio supplies'

/** The id of the first level's panel, which no item opens. */
const ROOT_PANEL_ID = 'root'

/** The made-up menu: groups of supplies, three levels deep, with no real shop, brand or product. */
export const SAMPLE_MENU: readonly MenuItem[] = [
  {
    id: 'brushes',
    label: 'Brushes',
    children: [
      {
        id: 'round-brushes',
        label: 'Round brushes',
        children: [
          { id: 'size-2', label: 'Size 2' },
          { id: 'size-6', label: 'Size 6' },
          { id: 'size-10', label: 'Size 10' },
        ],
      },
      {
        id: 'flat-brushes',
        label: 'Flat brushes',
        children: [
          { id: 'wide-flat', label: 'Wide flat' },
          { id: 'narrow-flat', label: 'Narrow flat' },
          { id: 'angled-flat', label: 'Angled flat', isDisabled: true },
        ],
      },
    ],
  },
  {
    id: 'paper',
    label: 'Paper',
    children: [
      {
        id: 'watercolour-pads',
        label: 'Watercolour pads',
        children: [
          { id: 'a5-pad', label: 'A5 pad' },
          { id: 'a4-pad', label: 'A4 pad' },
        ],
      },
      {
        id: 'sketchbooks',
        label: 'Sketchbooks',
        children: [
          { id: 'pocket-book', label: 'Pocket book' },
          { id: 'large-book', label: 'Large book' },
        ],
      },
    ],
  },
  { id: 'inks', label: 'Inks' },
  {
    id: 'easels',
    label: 'Easels',
    children: [
      { id: 'table-easel', label: 'Table easel' },
      { id: 'floor-easel', label: 'Floor easel' },
    ],
  },
  { id: 'gift-cards', label: 'Gift cards', isDisabled: true },
]

/** The id of the Back button, which the keyboard can be on as a menu row never is. */
export const BACK_ID = 'back'

/** The height of every row, in rem: 44 px at the browser's default size, so a finger has a target. */
const ROW_REM = 2.75

/**
 * The width of the frame's border on one side, in px (the 1px `border` of the frame's classes). The frame's height counts its border
 * box, so the rows of its levels, which fill the padding box, are this much short at each end unless the height adds it.
 */
const FRAME_BORDER_PX = 1

/** One level of the menu with the words around it. */
export interface MenuPanel {
  /** The id of the item that opens the level, or {@link ROOT_PANEL_ID} for the first level. */
  readonly id: string
  /** The words that title the level. */
  readonly title: string
  /** The words the Back button of the level names the level before by; `null` for the first level. */
  readonly backTitle: string | null
  /** The level's items. */
  readonly items: readonly MenuItem[]
}

/**
 * Lays a menu out as the list of its panels, the first level and one for each item that opens a next level.
 *
 * @param items - The items of the level to start from.
 * @param panel - The panel those items make up, without its items.
 * @returns The panel, then the panels of the items below it, depth first.
 *
 * @example
 * ```ts
 * panelsOf(SAMPLE_MENU, { id: 'root', title: 'Studio supplies', backTitle: null }).length // => 8
 * ```
 */
export function panelsOf(
  items: readonly MenuItem[],
  panel: Omit<MenuPanel, 'items'>,
): readonly MenuPanel[] {
  return [
    { ...panel, items },
    ...items.flatMap((item) =>
      item.children === undefined
        ? []
        : panelsOf(item.children, {
            id: item.id,
            title: item.label,
            backTitle: panel.title,
          }),
    ),
  ]
}

/** Every panel of the sample menu, first level first. The menu draws all of them and slides the one that shows into view. */
export const PANELS: readonly MenuPanel[] = panelsOf(SAMPLE_MENU, {
  id: ROOT_PANEL_ID,
  title: ROOT_TITLE,
  backTitle: null,
})

/**
 * Gives the height of the menu's frame for its tallest level, so that no level makes the page under the menu move: its
 * items, its title and, from the second level on, its Back button, each a row, and the frame's two borders. Without the
 * borders the last row would stand 2 px out of the frame's clip, and a finger would press it over 42 px, not 44.
 *
 * @returns The height as a CSS length.
 *
 * @example
 * ```ts
 * frameHeight() // => 'calc(16.5rem + 2px)'
 * ```
 */
export function frameHeight(): string {
  const tallest = Math.max(
    ...PANELS.map(
      (panel) => panel.items.length + (panel.id === ROOT_PANEL_ID ? 1 : 2),
    ),
  )
  return `calc(${String(tallest * ROW_REM)}rem + ${String(FRAME_BORDER_PX * 2)}px)`
}

/** What the menu holds. */
export interface MenuState {
  /** The ids of the items opened on the way to the level that shows: none for the first level. */
  readonly trail: readonly string[]
  /** The row that has the keyboard, or the Back button. */
  readonly focusId: string
  /** How many times the keyboard was sent to a row: a change makes the menu move the focus. */
  readonly focusSerial: number
  /** The leaf chosen last, or `null`. */
  readonly chosenId: string | null
  /** The sentence the live region says: what the last move did. */
  readonly message: string
}

/** What a reader does to the menu. */
export type MenuAction =
  | { readonly type: 'focus'; readonly id: string }
  | { readonly type: 'activate'; readonly id: string }
  | { readonly type: 'back' }

/**
 * Finds an item by its id, anywhere in the menu.
 *
 * @param items - The items to search.
 * @param id - The item's id.
 * @returns The item, or `undefined` when none has the id.
 *
 * @example
 * ```ts
 * findItem(SAMPLE_MENU, 'size-6')?.label // => 'Size 6'
 * ```
 */
export function findItem(
  items: readonly MenuItem[],
  id: string,
): MenuItem | undefined {
  // Each item in turn: the item itself, or one inside it
  for (const item of items) {
    // The item asked for
    if (item.id === id) {
      return item
    }
    const inside = findItem(item.children ?? [], id)
    // An item found below this one
    if (inside !== undefined) {
      return inside
    }
  }
  return undefined
}

/**
 * Names the panel that shows: the first level when nothing is open, else the one the last opened item leads to.
 *
 * @param trail - The ids of the items opened on the way.
 * @returns The panel's id.
 *
 * @example
 * ```ts
 * currentPanelId(['brushes', 'round-brushes']) // => 'round-brushes'
 * ```
 */
export function currentPanelId(trail: readonly string[]): string {
  return trail.at(-1) ?? ROOT_PANEL_ID
}

/**
 * Says where a panel waits or shows, as a share of the frame's width: 0 for the one that shows, -100 for a level
 * before it (it has slid out to the left) and 100 for every other (it waits at the right, to slide in).
 *
 * @param panelId - The panel's id.
 * @param trail - The ids of the items opened on the way.
 * @returns The offset in percent.
 *
 * @example
 * ```ts
 * panelOffset('brushes', ['brushes', 'round-brushes']) // => -100
 * ```
 */
export function panelOffset(panelId: string, trail: readonly string[]): number {
  // The panel that shows sits in the frame
  if (panelId === currentPanelId(trail)) {
    return 0
  }
  // The levels on the way to it have slid out to the left
  return [ROOT_PANEL_ID, ...trail.slice(0, -1)].includes(panelId) ? -100 : 100
}

/**
 * Finds the first item of a level that can be chosen.
 *
 * @param items - The level's items.
 * @returns The item's id, or the Back button's when every item is disabled.
 */
function firstEnabledId(items: readonly MenuItem[]): string {
  return items.find((item) => item.isDisabled !== true)?.id ?? BACK_ID
}

/**
 * The state the menu starts in: the first level, with the keyboard waiting on its first item that can be chosen.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialMenuState().trail // => []
 * ```
 */
export function initialMenuState(): MenuState {
  return {
    trail: [],
    focusId: firstEnabledId(SAMPLE_MENU),
    focusSerial: 0,
    chosenId: null,
    message: '',
  }
}

/**
 * Presses an item: a disabled one says it is unavailable, one with a next level slides that level in and gives the
 * keyboard to its first item that can be chosen, and a leaf is chosen.
 *
 * @param state - The state before.
 * @param item - The item pressed.
 * @returns The state after.
 */
function activateItem(state: MenuState, item: MenuItem): MenuState {
  // A disabled item does nothing but say so
  if (item.isDisabled === true) {
    return {
      ...state,
      focusId: item.id,
      message: `${item.label} is unavailable.`,
    }
  }
  const children = item.children
  // A leaf is chosen, and the keyboard stays on it
  if (children === undefined) {
    return {
      ...state,
      focusId: item.id,
      chosenId: item.id,
      message: `Chosen: ${item.label}.`,
    }
  }
  return {
    ...state,
    trail: [...state.trail, item.id],
    focusId: firstEnabledId(children),
    focusSerial: state.focusSerial + 1,
    message: `${item.label}, ${countWords(children.length, 'item', 'items')}.`,
  }
}

/**
 * Moves the menu on one step.
 *
 * The specimen's component runs it for every press and key.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * menuReducer(initialMenuState(), { type: 'activate', id: 'paper' }).trail // => ['paper']
 * ```
 */
export function menuReducer(state: MenuState, action: MenuAction): MenuState {
  // One case for each thing a reader can do
  switch (action.type) {
    case 'focus':
      return {
        ...state,
        focusId: action.id,
        focusSerial: state.focusSerial + 1,
      }
    case 'activate': {
      const item = findItem(SAMPLE_MENU, action.id)
      return item === undefined ? state : activateItem(state, item)
    }
    case 'back': {
      const opener = state.trail.at(-1)
      // The first level has nothing before it
      if (opener === undefined) {
        return state
      }
      const trail = state.trail.slice(0, -1)
      return {
        ...state,
        trail,
        focusId: opener,
        focusSerial: state.focusSerial + 1,
        message: `${PANELS.find((panel) => panel.id === currentPanelId(trail))?.title ?? ROOT_TITLE}.`,
      }
    }
  }
}

/**
 * Turns a key press on a row into what the menu does: the arrows move within the level, Home and End go to its ends,
 * Right opens an item that has a next level, and Left and Backspace go back. Enter and Space are the button's own
 * press, which the menu takes as a click. A key that means nothing here gives `null`, so that the browser keeps it.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param items - The items of the level the row is in.
 * @param itemId - The id of the row that has the key.
 * @param depth - How many levels deep the menu is: 0 for the first.
 * @returns The action, or `null` for a key the menu does not take.
 *
 * @example
 * ```ts
 * actionForKey('ArrowDown', SAMPLE_MENU, 'brushes', 0) // => { type: 'focus', id: 'paper' }
 * ```
 */
export function actionForKey(
  key: string,
  items: readonly MenuItem[],
  itemId: string,
  depth: number,
): MenuAction | null {
  const index = items.findIndex((item) => item.id === itemId)
  const moveTo = idForListKey(
    key,
    items.map((item) => item.id),
    index,
  )
  // An arrow, Home or End moves within the level
  if (moveTo !== null) {
    return { type: 'focus', id: moveTo }
  }
  // One case for each other key the menu takes
  switch (key) {
    case 'ArrowRight':
      return items[index]?.children === undefined
        ? null
        : { type: 'activate', id: itemId }
    case 'ArrowLeft':
    case 'Backspace':
      return depth === 0 ? null : { type: 'back' }
    default:
      return null
  }
}
