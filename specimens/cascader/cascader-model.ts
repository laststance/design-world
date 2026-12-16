import { countWords } from '../../lib/count-words.ts'
import { idForListKey } from '../shared/list-navigation.ts'

/** One option of the cascader: a place in the made-up hierarchy of regions, areas and towns. */
export interface CascaderNode {
  /** The node's id, unique in the tree. */
  readonly id: string
  /** The words the option shows and the field repeats in its path. */
  readonly label: string
  /** Whether the option cannot be chosen or opened; it stays in the list, in words. */
  readonly isDisabled?: boolean
  /** The next level: none for an end point, an empty list for a branch that has nothing in it yet. */
  readonly children?: readonly CascaderNode[]
  /** The next level of a branch that arrives after a wait, as a list that is fetched when the branch is opened. */
  readonly arrivesLater?: readonly CascaderNode[]
}

/** What a column of the panel holds. */
export interface CascaderColumn {
  /** The id of the option whose next level this column is, or `null` for the first column. */
  readonly parentId: string | null
  /** The options of the column; none while it loads or when the branch is empty. */
  readonly nodes: readonly CascaderNode[]
  /** Whether the column lists its options, waits for them or has none to list. */
  readonly status: 'ready' | 'loading' | 'empty'
}

/** The made-up places the specimen chooses from: no real region, town or street. */
export const SAMPLE_TREE: readonly CascaderNode[] = [
  {
    id: 'marlowe-coast',
    label: 'Marlowe Coast',
    children: [
      {
        id: 'ashby-reach',
        label: 'Ashby Reach',
        children: [
          { id: 'millbrook', label: 'Millbrook' },
          { id: 'quay-street', label: 'Quay Street' },
          { id: 'tern-wharf', label: 'Tern Wharf', isDisabled: true },
        ],
      },
      {
        id: 'tern-point',
        label: 'Tern Point',
        children: [
          { id: 'gull-hollow', label: 'Gull Hollow' },
          { id: 'windle', label: 'Windle' },
        ],
      },
    ],
  },
  {
    id: 'highmoor',
    label: 'Highmoor',
    children: [
      {
        id: 'cairn-vale',
        label: 'Cairn Vale',
        children: [
          { id: 'foxden', label: 'Foxden' },
          { id: 'stonebridge', label: 'Stonebridge' },
        ],
      },
      {
        id: 'eastfold',
        label: 'Eastfold',
        arrivesLater: [
          { id: 'marren', label: 'Marren' },
          { id: 'pellam', label: 'Pellam' },
        ],
      },
    ],
  },
  { id: 'saltmere', label: 'Saltmere', isDisabled: true, children: [] },
  { id: 'quietfen', label: 'Quietfen', children: [] },
]

/** The words of the field before anything is chosen. */
export const FIELD_PLACEHOLDER = 'Choose a place'

/**
 * The name of the first list, the top places, which no option opened: the one-list panel's heading there, the place its
 * Back returns to from the second level, and the name of the first column.
 */
export const FIRST_LIST_NAME = 'Places'

/**
 * What a list says in place of its options while they are on their way. The panel and the state key's pictures of a
 * list that loads read it, so that the two say the same.
 */
export const LOADING_NOTE = 'Loading places…'

/**
 * What a list says in place of its options when it has none. The panel and the state key's pictures of an empty list
 * read it, so that the two say the same.
 */
export const EMPTY_NOTE = 'Nothing here yet.'

/**
 * Writes the words of the one-list panel's Back button, which name the list it returns to.
 *
 * The one-list panel and the state key's pictures of it write them, so that the two say the same.
 *
 * @param listName - The name of the list before: the option that opened it, or {@link FIRST_LIST_NAME}.
 * @returns The button's words.
 *
 * @example
 * ```ts
 * backWordsOf('Highmoor') // => 'Back to Highmoor'
 * ```
 */
export function backWordsOf(listName: string): string {
  return `Back to ${listName}`
}

/** How long a branch that arrives later takes to come, in milliseconds. */
export const LOAD_MS = 800

/**
 * Finds the ids from the first column down to a node, by depth first search.
 *
 * {@link cascaderReducer} calls it to turn the id of a chosen end point into the path the field shows.
 *
 * @param nodes - The options to search.
 * @param id - The id of the node to reach.
 * @returns The ids of the path, ending with `id`; an empty list when no node has the id.
 *
 * @example
 * ```ts
 * pathTo(SAMPLE_TREE, 'millbrook') // => ['marlowe-coast', 'ashby-reach', 'millbrook']
 * ```
 */
export function pathTo(
  nodes: readonly CascaderNode[],
  id: string,
): readonly string[] {
  // Each node in turn: the node itself, or a path through one of its next levels
  for (const node of nodes) {
    // The node asked for ends the path
    if (node.id === id) {
      return [node.id]
    }
    const inside = pathTo(
      [...(node.children ?? []), ...(node.arrivesLater ?? [])],
      id,
    )
    // A path found below this node starts with it
    if (inside.length > 0) {
      return [node.id, ...inside]
    }
  }
  return []
}

/**
 * Finds a node by its id.
 *
 * @param nodes - The options to search.
 * @param id - The id of the node.
 * @returns The node, or `undefined` when no node has the id.
 *
 * @example
 * ```ts
 * findNode(SAMPLE_TREE, 'highmoor')?.label // => 'Highmoor'
 * ```
 */
export function findNode(
  nodes: readonly CascaderNode[],
  id: string,
): CascaderNode | undefined {
  // Each node in turn: the node itself, or one inside it
  for (const node of nodes) {
    // The node asked for
    if (node.id === id) {
      return node
    }
    const inside = findNode(
      [...(node.children ?? []), ...(node.arrivesLater ?? [])],
      id,
    )
    // A node found below this one
    if (inside !== undefined) {
      return inside
    }
  }
  return undefined
}

/**
 * Writes a path the way the field shows it: the labels of its nodes, divided by a slash.
 *
 * @param ids - The ids of the path, from the first column down.
 * @returns The path in words, or an empty string for no path.
 *
 * @example
 * ```ts
 * labelOfPath(['marlowe-coast', 'ashby-reach', 'millbrook']) // => 'Marlowe Coast / Ashby Reach / Millbrook'
 * ```
 */
export function labelOfPath(ids: readonly string[]): string {
  return ids.map((id) => findNode(SAMPLE_TREE, id)?.label ?? id).join(' / ')
}

/**
 * Tells whether a node leads to a next level, whether the level is ready, still to come or empty.
 *
 * @param node - The node.
 * @returns `false` for an end point, which is what a choice commits.
 *
 * @example
 * ```ts
 * hasNextLevel({ id: 'a', label: 'A', children: [] }) // => true
 * ```
 */
export function hasNextLevel(node: CascaderNode): boolean {
  return node.children !== undefined || node.arrivesLater !== undefined
}

/**
 * Lays out the columns the panel shows for the options that are open.
 *
 * The first column holds the top options; each id of the trail adds the next level of that option.
 *
 * @param trail - The ids of the options that are open, one for each column after the first.
 * @param loadedIds - The ids of the branches whose list has arrived.
 * @returns The columns, left to right.
 *
 * @example
 * ```ts
 * columnsOf(['highmoor'], []).map((column) => column.parentId) // => [null, 'highmoor']
 * ```
 */
export function columnsOf(
  trail: readonly string[],
  loadedIds: readonly string[],
): readonly CascaderColumn[] {
  const columns: CascaderColumn[] = [
    { parentId: null, nodes: SAMPLE_TREE, status: 'ready' },
  ]
  // Each open option adds its next level
  for (const id of trail) {
    const node = findNode(SAMPLE_TREE, id)
    // An id that names no node, or an end point, adds no column
    if (node === undefined || !hasNextLevel(node)) {
      continue
    }
    const arrived = node.arrivesLater !== undefined && loadedIds.includes(id)
    const nodes = arrived ? (node.arrivesLater ?? []) : (node.children ?? [])
    const isWaiting = node.arrivesLater !== undefined && !arrived
    columns.push({
      parentId: id,
      nodes,
      status: isWaiting ? 'loading' : nodes.length === 0 ? 'empty' : 'ready',
    })
  }
  return columns
}

/** What the panel and the field hold. */
export interface CascaderState {
  /** Whether the panel is open. */
  readonly isOpen: boolean
  /** The ids of the chosen path, from the first column down; empty before a choice. */
  readonly committed: readonly string[]
  /** The ids of the options that are open while the panel is: the columns after the first. */
  readonly trail: readonly string[]
  /** The ids of the branches whose list has arrived. */
  readonly loadedIds: readonly string[]
  /** The id of the branch whose list is on its way, or `null`. */
  readonly loadingId: string | null
  /** The option that has the keyboard, or `null` while the panel is closed. */
  readonly focusId: string | null
  /** The sentence the live region says: what the last move did. */
  readonly message: string
}

/** What a reader or a timer does to the cascader. */
export type CascaderAction =
  | { readonly type: 'open' }
  | { readonly type: 'close' }
  | { readonly type: 'focus'; readonly id: string }
  | {
      readonly type: 'expand'
      readonly id: string
      readonly depth: number
    }
  | { readonly type: 'back'; readonly depth: number }
  | { readonly type: 'up' }
  | { readonly type: 'commit'; readonly id: string }
  | { readonly type: 'loaded'; readonly id: string }

/**
 * The state the cascader starts in: closed, nothing chosen.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialCascaderState().committed // => []
 * ```
 */
export function initialCascaderState(): CascaderState {
  return {
    isOpen: false,
    committed: [],
    trail: [],
    loadedIds: [],
    loadingId: null,
    focusId: null,
    message: '',
  }
}

/**
 * Finds the first option of a list that can be chosen or opened.
 *
 * @param nodes - The options of a column.
 * @returns The option, or `undefined` when every option is disabled or the list is empty.
 */
function firstEnabled(
  nodes: readonly CascaderNode[],
): CascaderNode | undefined {
  return nodes.find((node) => node.isDisabled !== true)
}

/**
 * Opens the panel on the chosen path: the columns that lead to the chosen end point, and the keyboard on that end
 * point, or on the first option that can be chosen when nothing is chosen yet.
 *
 * @param state - The state before.
 * @returns The state with the panel open.
 */
function openPanel(state: CascaderState): CascaderState {
  const chosen = state.committed.at(-1)
  return {
    ...state,
    isOpen: true,
    trail: state.committed.slice(0, -1),
    focusId: chosen ?? firstEnabled(SAMPLE_TREE)?.id ?? null,
    message: '',
  }
}

/**
 * Opens the next level of an option, or says why it stays shut: a disabled option does nothing but say so, a branch
 * that arrives later starts to load, an empty branch says it is empty and a ready one gives the keyboard to its first
 * option that can be chosen.
 *
 * @param state - The state before.
 * @param node - The option that was pressed.
 * @param depth - The column the option is in, counted from 0.
 * @returns The state after.
 */
function expandNode(
  state: CascaderState,
  node: CascaderNode,
  depth: number,
): CascaderState {
  // A disabled option opens nothing and says so
  if (node.isDisabled === true) {
    return {
      ...state,
      focusId: node.id,
      message: `${node.label} is unavailable.`,
    }
  }
  const trail = [...state.trail.slice(0, depth), node.id]
  const isWaiting =
    node.arrivesLater !== undefined && !state.loadedIds.includes(node.id)
  // A branch that has not arrived starts to load, and the keyboard stays on its option
  if (isWaiting) {
    return {
      ...state,
      trail,
      loadingId: node.id,
      focusId: node.id,
      message: `Loading the places in ${node.label}.`,
    }
  }
  const next = columnsOf(trail, state.loadedIds).at(-1)
  const first = firstEnabled(next?.nodes ?? [])
  // A branch with nothing to list says so, and the keyboard stays on its option
  if (first === undefined) {
    return {
      ...state,
      trail,
      focusId: node.id,
      message: `${node.label} has nothing in it yet.`,
    }
  }
  return {
    ...state,
    trail,
    focusId: first.id,
    message: `${node.label} opened, ${countWords(next?.nodes.length ?? 0, 'place', 'places')}.`,
  }
}

/**
 * Moves the cascader on one step.
 *
 * The specimen's hook runs it for every press, key and timer.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * cascaderReducer(initialCascaderState(), { type: 'open' }).isOpen // => true
 * ```
 */
export function cascaderReducer(
  state: CascaderState,
  action: CascaderAction,
): CascaderState {
  // One case for each thing that can happen
  switch (action.type) {
    case 'open':
      return openPanel(state)
    case 'close':
      return {
        ...state,
        isOpen: false,
        trail: [],
        loadingId: null,
        focusId: null,
        message: '',
      }
    case 'focus':
      return { ...state, focusId: action.id }
    case 'expand': {
      const node = findNode(SAMPLE_TREE, action.id)
      return node === undefined ? state : expandNode(state, node, action.depth)
    }
    case 'back':
      // From the second column on, the keyboard goes to the option that opened the column
      return action.depth === 0
        ? state
        : {
            ...state,
            trail: state.trail.slice(0, action.depth),
            focusId: state.trail[action.depth - 1] ?? state.focusId,
          }
    case 'up':
      return {
        ...state,
        trail: state.trail.slice(0, -1),
        focusId: state.trail.at(-1) ?? state.focusId,
        message: '',
      }
    case 'commit': {
      const committed = pathTo(SAMPLE_TREE, action.id)
      const chosen = findNode(SAMPLE_TREE, action.id)
      // A disabled end point is not chosen: the panel stays open and says so
      if (chosen?.isDisabled === true) {
        return {
          ...state,
          focusId: chosen.id,
          message: `${chosen.label} is unavailable.`,
        }
      }
      return {
        ...state,
        isOpen: false,
        committed,
        trail: [],
        focusId: null,
        message: `Chosen: ${labelOfPath(committed)}.`,
      }
    }
    case 'loaded': {
      const node = findNode(SAMPLE_TREE, action.id)
      return {
        ...state,
        loadedIds: [...state.loadedIds, action.id],
        loadingId: null,
        message: `${countWords(node?.arrivesLater?.length ?? 0, 'place', 'places')} arrived in ${node?.label ?? 'the branch'}.`,
      }
    }
  }
}

/** What a key press needs to know to become an action. */
interface KeyContext {
  /** The column of the option that has the key. */
  readonly column: readonly CascaderNode[]
  /** The option that has the key. */
  readonly node: CascaderNode
  /** The column's place, counted from 0. */
  readonly depth: number
  /** Whether the panel shows every column side by side or one list at a time. */
  readonly layout: 'columns' | 'drill'
}

/**
 * Turns a key press on an option into what the cascader does.
 *
 * The arrows move within the column, Right and Enter open the next level or choose an end point, Left goes back to the
 * column before, and Home and End go to the ends. A key that means nothing here gives `null`, so that the browser
 * keeps it.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param context - The option, its column and the layout.
 * @returns The action, or `null` for a key the cascader does not take.
 *
 * @example
 * ```ts
 * actionForKey('ArrowDown', { column: SAMPLE_TREE, node: SAMPLE_TREE[0], depth: 0, layout: 'columns' })
 * // => { type: 'focus', id: 'highmoor' }
 * ```
 */
export function actionForKey(
  key: string,
  context: KeyContext,
): CascaderAction | null {
  const { column, node, depth, layout } = context
  const index = column.findIndex((candidate) => candidate.id === node.id)
  const moveTo = idForListKey(
    key,
    column.map((candidate) => candidate.id),
    index,
  )
  // An arrow, Home or End moves within the column
  if (moveTo !== null) {
    return { type: 'focus', id: moveTo }
  }
  // One case for each other key the cascader takes
  switch (key) {
    case 'ArrowRight':
      return hasNextLevel(node) ? { type: 'expand', id: node.id, depth } : null
    case 'Enter':
    case ' ':
      return hasNextLevel(node)
        ? { type: 'expand', id: node.id, depth }
        : { type: 'commit', id: node.id }
    case 'ArrowLeft':
    case 'Backspace':
      // The first column has nothing before it
      if (depth === 0) {
        return null
      }
      return layout === 'columns' ? { type: 'back', depth } : { type: 'up' }
    default:
      return null
  }
}
