/** Where a pack comes from: one of three made-up shelves. */
type PackSourceId = 'alder' | 'birch' | 'cedar'

/** Whether a pack is joined to a workspace, joined to nothing, or joined to something that is gone. */
type PackLink = 'linked' | 'unlinked' | 'broken'

/** One row of the list: a made-up pack of templates. */
export interface Pack {
  /** The pack's id, unique in the list. */
  readonly id: string
  /** The pack's name, as a row shows it. */
  readonly name: string
  /** The shelf the pack comes from. */
  readonly source: PackSourceId
  /** Whether the pack is joined to a workspace. */
  readonly link: PackLink
  /** Whether Delete leaves the pack alone: a locked pack can be ticked, and is skipped. */
  readonly isLocked: boolean
}

/** The three shelves, with the words a filter and a menu show. */
export const SOURCES: readonly {
  readonly id: PackSourceId
  readonly label: string
}[] = [
  { id: 'alder', label: 'Alder shelf' },
  { id: 'birch', label: 'Birch shelf' },
  { id: 'cedar', label: 'Cedar shelf' },
]

/** The words of the three links, as a row and a menu show them. */
export const LINK_LABELS: Readonly<Record<PackLink, string>> = {
  linked: 'Linked',
  unlinked: 'Not linked',
  broken: 'Broken link',
}

/** The made-up names of the packs, in the order they stand when the list is sorted by name. */
const PACK_NAMES: readonly string[] = [
  'Aster ledger',
  'Birch notes',
  'Cedar planner',
  'Dune sketches',
  'Ember stamps',
  'Fennel recipes',
  'Garnet charts',
  'Heron journal',
  'Iris templates',
  'Juniper labels',
  'Kelp tracker',
  'Lark habits',
  'Maple inventory',
  'Nettle checklists',
  'Oak timeline',
  'Pebble budget',
  'Quill snippets',
  'Reed outlines',
  'Sage handbook',
  'Tern routes',
  'Umber palettes',
  'Vale reminders',
  'Willow forms',
  'Yarrow letters',
]

/** The places in the list of the packs that are not joined to a workspace, and of those whose link is broken. */
const UNLINKED_PLACES: readonly number[] = [3, 10, 19]
const BROKEN_PLACES: readonly number[] = [6, 13, 21]

/** The places of the locked packs. */
const LOCKED_PLACES: readonly number[] = [8, 15]

/**
 * Builds the link of the pack at a place of the list.
 *
 * @param place - The pack's place in the list, from 0.
 * @returns `unlinked` or `broken` for the places set apart for them, else `linked`.
 */
function linkAt(place: number): PackLink {
  // The places set apart for a pack with no workspace
  if (UNLINKED_PLACES.includes(place)) {
    return 'unlinked'
  }
  return BROKEN_PLACES.includes(place) ? 'broken' : 'linked'
}

/** The made-up packs the specimens list: no real product, shelf or person. */
const SAMPLE_PACKS: readonly Pack[] = PACK_NAMES.map((name, place) => ({
  id: `pack-${String(place + 1)}`,
  name,
  source: SOURCES[place % SOURCES.length]?.id ?? 'alder',
  link: linkAt(place),
  isLocked: LOCKED_PLACES.includes(place),
}))

/** What a list of packs holds: the rows, what filters them and what is ticked. */
export interface PackState {
  /** The ids of the packs a delete took out of the list. */
  readonly removedIds: readonly string[]
  /** The words in the search field: a pack is listed while its name holds them. */
  readonly query: string
  /** The shelf the list is narrowed to, or `all`. */
  readonly sourceFilter: 'all' | PackSourceId
  /** Whether the list runs from A to Z. */
  readonly isAscending: boolean
  /** The ids of the ticked packs, in the order they were ticked. */
  readonly selectedIds: readonly string[]
  /** The pack a range starts from: the last one that was ticked or clicked. */
  readonly anchorId: string | null
  /** Whether the bar asks to confirm a delete instead of showing the actions. */
  readonly isConfirmingDelete: boolean
  /** The sentence the live region says: what the last move did. */
  readonly message: string
}

/** What a menu of scopes can select: nothing, what the list shows, every pack, or the packs of one kind. */
type PackScope =
  | { readonly kind: 'none' }
  | { readonly kind: 'visible' }
  | { readonly kind: 'everything' }
  | { readonly kind: 'link'; readonly link: PackLink }
  | { readonly kind: 'source'; readonly source: PackSourceId }

/** What a reader does to the list. */
export type PackAction =
  | { readonly type: 'toggle'; readonly id: string }
  | { readonly type: 'only'; readonly id: string }
  | { readonly type: 'range'; readonly id: string }
  | { readonly type: 'toggleAll' }
  | { readonly type: 'scope'; readonly scope: PackScope }
  | { readonly type: 'clear' }
  | { readonly type: 'query'; readonly query: string }
  | { readonly type: 'source'; readonly source: 'all' | PackSourceId }
  | { readonly type: 'sort' }
  | { readonly type: 'askDelete' }
  | { readonly type: 'cancelDelete' }
  | { readonly type: 'confirmDelete' }
  | { readonly type: 'copy' }
  | { readonly type: 'reset' }

/** How much of what the list shows is ticked: nothing, some of it, or all of it. */
type SelectionLevel = 'none' | 'some' | 'all'

/**
 * The state the list starts in: every sample pack, nothing ticked, no filter.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialPackState().selectedIds // => []
 * ```
 */
export function initialPackState(): PackState {
  return {
    removedIds: [],
    query: '',
    sourceFilter: 'all',
    isAscending: true,
    selectedIds: [],
    anchorId: null,
    isConfirmingDelete: false,
    message: '',
  }
}

/**
 * Writes how many packs there are, with the right noun.
 *
 * @param count - How many.
 * @returns `1 pack`, `3 packs`.
 *
 * @example
 * ```ts
 * packsIn(3) // => '3 packs'
 * ```
 */
export function packsIn(count: number): string {
  return `${String(count)} ${count === 1 ? 'pack' : 'packs'}`
}

/**
 * Lists the packs a delete has not taken out, in name order, with no filter.
 *
 * @param state - The state.
 * @returns The packs that are still in the list.
 *
 * @example
 * ```ts
 * remainingPacks(initialPackState()).length // => 24
 * ```
 */
export function remainingPacks(state: PackState): readonly Pack[] {
  const kept = SAMPLE_PACKS.filter(
    (pack) => !state.removedIds.includes(pack.id),
  )
  return state.isAscending ? kept : kept.toReversed()
}

/**
 * Lists the packs the list shows: the ones left, narrowed by the words in the search field and by the shelf.
 *
 * @param state - The state.
 * @returns The packs a row is drawn for, in the order of the sort.
 *
 * @example
 * ```ts
 * visiblePacks({ ...initialPackState(), query: 'oak' }).map((pack) => pack.name) // => ['Oak timeline']
 * ```
 */
export function visiblePacks(state: PackState): readonly Pack[] {
  const words = state.query.trim().toLowerCase()
  return remainingPacks(state).filter(
    (pack) =>
      pack.name.toLowerCase().includes(words) &&
      (state.sourceFilter === 'all' || pack.source === state.sourceFilter),
  )
}

/**
 * Lists the ticked packs that are still in the list.
 *
 * @param state - The state.
 * @returns The ticked packs, in the order of the list.
 *
 * @example
 * ```ts
 * selectedPacks({ ...initialPackState(), selectedIds: ['pack-2'] }).length // => 1
 * ```
 */
export function selectedPacks(state: PackState): readonly Pack[] {
  return remainingPacks(state).filter((pack) =>
    state.selectedIds.includes(pack.id),
  )
}

/**
 * Counts the ticked packs that Delete would leave alone because they are locked.
 *
 * @param state - The state.
 * @returns How many ticked packs are locked.
 *
 * @example
 * ```ts
 * lockedInSelection({ ...initialPackState(), selectedIds: ['pack-9'] }) // => 1
 * ```
 */
export function lockedInSelection(state: PackState): number {
  return selectedPacks(state).filter((pack) => pack.isLocked).length
}

/**
 * Says how much of what the list shows is ticked, which a master check box shows as empty, mixed or full.
 *
 * @param state - The state.
 * @returns `none` when no shown pack is ticked, `all` when every shown pack is, else `some`.
 *
 * @example
 * ```ts
 * selectionLevelOf({ ...initialPackState(), selectedIds: ['pack-1'] }) // => 'some'
 * ```
 */
export function selectionLevelOf(state: PackState): SelectionLevel {
  const shown = visiblePacks(state)
  const ticked = shown.filter((pack) => state.selectedIds.includes(pack.id))
  // Nothing shown is ticked, or nothing is shown
  if (ticked.length === 0 || shown.length === 0) {
    return 'none'
  }
  return ticked.length === shown.length ? 'all' : 'some'
}

/**
 * Tells whether a filter hides packs while every shown pack is ticked, so that the list can offer to tick the hidden ones
 * too: "All 6 packs that match are selected. Select all 21 packs."
 *
 * @param state - The state.
 * @returns Whether the banner of the smart select shows.
 *
 * @example
 * ```ts
 * isEscalationOffered(initialPackState()) // => false
 * ```
 */
export function isEscalationOffered(state: PackState): boolean {
  const total = remainingPacks(state).length
  const shown = visiblePacks(state).length
  return (
    shown > 0 &&
    shown < total &&
    selectionLevelOf(state) === 'all' &&
    state.selectedIds.length < total
  )
}

/**
 * Counts the packs a scope of the menu would tick, so that the menu can show the count beside its name.
 *
 * @param state - The state.
 * @param scope - What the menu item selects.
 * @returns How many packs the item selects.
 *
 * @example
 * ```ts
 * countInScope(initialPackState(), { kind: 'link', link: 'broken' }) // => 3
 * ```
 */
export function countInScope(state: PackState, scope: PackScope): number {
  return idsInScope(state, scope).length
}

/**
 * Lists the ids a scope selects.
 *
 * @param state - The state.
 * @param scope - What to select.
 * @returns The ids, in the order of the list.
 */
function idsInScope(state: PackState, scope: PackScope): readonly string[] {
  // Each scope picks its packs from what the list holds
  switch (scope.kind) {
    case 'none':
      return []
    case 'visible':
      return visiblePacks(state).map((pack) => pack.id)
    case 'everything':
      return remainingPacks(state).map((pack) => pack.id)
    case 'link':
      return remainingPacks(state)
        .filter((pack) => pack.link === scope.link)
        .map((pack) => pack.id)
    case 'source':
      return remainingPacks(state)
        .filter((pack) => pack.source === scope.source)
        .map((pack) => pack.id)
  }
}

/** One item of the scope menu: its words, what it selects and the key that does the same, if there is one. */
interface ScopeItem {
  /** The words of the item. */
  readonly label: string
  /** What the item selects. */
  readonly scope: PackScope
  /** The key that does the same without the menu. */
  readonly hint?: string
}

/** The scope menu's groups, in the order they stand: the two basic choices, the packs of one state, the packs of one shelf. */
export const SCOPE_GROUPS: readonly {
  readonly label: string
  readonly items: readonly ScopeItem[]
}[] = [
  {
    label: 'Select',
    items: [
      { label: 'All visible', scope: { kind: 'visible' }, hint: 'Ctrl+A' },
      { label: 'None', scope: { kind: 'none' }, hint: 'Esc' },
    ],
  },
  {
    label: 'By state',
    items: [
      {
        label: LINK_LABELS.unlinked,
        scope: { kind: 'link', link: 'unlinked' },
      },
      { label: LINK_LABELS.broken, scope: { kind: 'link', link: 'broken' } },
      { label: LINK_LABELS.linked, scope: { kind: 'link', link: 'linked' } },
    ],
  },
  {
    label: 'By shelf',
    items: SOURCES.map((source) => ({
      label: source.label,
      scope: { kind: 'source', source: source.id },
    })),
  },
]

/**
 * Tells whether an item of the scope menu is off: a scope that holds no pack, and None while nothing is ticked.
 *
 * @param state - The state.
 * @param scope - What the item selects.
 * @returns Whether the item cannot be chosen.
 *
 * @example
 * ```ts
 * isScopeOff(initialPackState(), { kind: 'none' }) // => true
 * ```
 */
export function isScopeOff(state: PackState, scope: PackScope): boolean {
  return scope.kind === 'none'
    ? state.selectedIds.length === 0
    : countInScope(state, scope) === 0
}

/**
 * Says what is ticked, for the live region.
 *
 * @param count - How many packs are ticked.
 * @returns A sentence such as `2 packs selected.`.
 */
function selectedSentence(count: number): string {
  return count === 0 ? 'Selection cleared.' : `${packsIn(count)} selected.`
}

/**
 * Ticks the packs between the anchor and a pack, both included, among the packs the list shows, and keeps what was
 * ticked before.
 *
 * @param state - The state before.
 * @param id - The pack a Shift-click or Shift-arrow reached.
 * @returns The ticked ids after.
 */
function rangeTo(state: PackState, id: string): readonly string[] {
  const ids = visiblePacks(state).map((pack) => pack.id)
  const from = ids.indexOf(state.anchorId ?? id)
  const to = ids.indexOf(id)
  const between = ids.slice(Math.min(from, to), Math.max(from, to) + 1)
  return [...new Set([...state.selectedIds, ...between])]
}

/**
 * Applies a scope of the menu: it ticks exactly the packs of the scope, and clears the search and the shelf filter when
 * the scope reaches past what the list shows, so that every ticked pack has a row to show it.
 *
 * @param state - The state before.
 * @param scope - What to select.
 * @returns The state after.
 */
function applyScope(state: PackState, scope: PackScope): PackState {
  const ids = idsInScope(state, scope)
  const isWide = scope.kind !== 'visible' && scope.kind !== 'none'
  return {
    ...state,
    query: isWide ? '' : state.query,
    sourceFilter: isWide ? 'all' : state.sourceFilter,
    selectedIds: ids,
    anchorId: ids[0] ?? null,
    isConfirmingDelete: false,
    message: selectedSentence(ids.length),
  }
}

/**
 * Takes out the ticked packs that are not locked, empties the selection and says what happened.
 *
 * @param state - The state before.
 * @returns The state after: the packs gone, nothing ticked, no question asked.
 */
function deleteTicked(state: PackState): PackState {
  const locked = lockedInSelection(state)
  const gone = selectedPacks(state).filter((pack) => !pack.isLocked)
  const skipped = locked === 0 ? '' : ` ${packsIn(locked)} locked, left alone.`
  return {
    ...state,
    removedIds: [...state.removedIds, ...gone.map((pack) => pack.id)],
    selectedIds: [],
    anchorId: null,
    isConfirmingDelete: false,
    message: `Deleted ${packsIn(gone.length)}.${skipped}`,
  }
}

/**
 * Moves the list on one step.
 *
 * The specimens' components run it for every tick, click, key and menu choice.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * packReducer(initialPackState(), { type: 'toggle', id: 'pack-1' }).selectedIds // => ['pack-1']
 * ```
 */
export function packReducer(state: PackState, action: PackAction): PackState {
  // One case for each thing a reader can do
  switch (action.type) {
    case 'toggle': {
      const isTicked = state.selectedIds.includes(action.id)
      const selectedIds = isTicked
        ? state.selectedIds.filter((id) => id !== action.id)
        : [...state.selectedIds, action.id]
      return {
        ...state,
        selectedIds,
        anchorId: action.id,
        isConfirmingDelete: selectedIds.length > 0 && state.isConfirmingDelete,
        message: selectedSentence(selectedIds.length),
      }
    }
    case 'only':
      return {
        ...state,
        selectedIds: [action.id],
        anchorId: action.id,
        isConfirmingDelete: false,
        message: selectedSentence(1),
      }
    case 'range': {
      const selectedIds = rangeTo(state, action.id)
      return {
        ...state,
        selectedIds,
        anchorId: state.anchorId ?? action.id,
        message: selectedSentence(selectedIds.length),
      }
    }
    case 'toggleAll':
      return applyScope(
        state,
        selectionLevelOf(state) === 'all'
          ? { kind: 'none' }
          : { kind: 'visible' },
      )
    case 'scope':
      return applyScope(state, action.scope)
    case 'clear':
      return applyScope(state, { kind: 'none' })
    case 'query':
      return { ...state, query: action.query }
    case 'source':
      return { ...state, sourceFilter: action.source }
    case 'sort':
      return { ...state, isAscending: !state.isAscending }
    case 'askDelete':
      return {
        ...state,
        isConfirmingDelete: state.selectedIds.length > 0,
        message: `Delete ${packsIn(state.selectedIds.length)}? Confirm or cancel.`,
      }
    case 'cancelDelete':
      return {
        ...state,
        isConfirmingDelete: false,
        message: 'Delete cancelled.',
      }
    case 'confirmDelete':
      return deleteTicked(state)
    case 'copy':
      return {
        ...state,
        selectedIds: [],
        anchorId: null,
        message: `Copied ${packsIn(state.selectedIds.length)} to the Studio shelf.`,
      }
    case 'reset':
      return { ...initialPackState(), message: 'The sample list is back.' }
  }
}

/**
 * Says which search and which shelf the rows belong to, for the chip that stays while the toolbar is swapped.
 *
 * @param state - The state.
 * @returns A phrase such as `“oak” on Alder shelf`, or `null` while neither a search nor a shelf narrows the list.
 *
 * @example
 * ```ts
 * filterContextOf({ ...initialPackState(), query: 're' }) // => '“re”'
 * ```
 */
export function filterContextOf(state: PackState): string | null {
  const words = state.query.trim()
  const shelf = SOURCES.find(
    (source) => source.id === state.sourceFilter,
  )?.label
  const parts = [words === '' ? null : `“${words}”`, shelf ?? null].filter(
    (part) => part !== null,
  )
  return parts.length === 0 ? null : parts.join(' on ')
}

/**
 * Reads a click on a row of the inspector's list: Shift extends a range, Ctrl or Command (or the Tap adds switch)
 * adds or takes away one pack, and a plain click selects that pack alone.
 *
 * @param id - The pack that was clicked.
 * @param modifiers - Which modifier keys were held.
 * @param modifiers.shift - Whether Shift was held.
 * @param modifiers.command - Whether Ctrl or Command was held.
 * @param isTapAdding - Whether the Tap adds switch is on, for a screen with no modifier keys.
 * @returns The action that moves the list on.
 *
 * @example
 * ```ts
 * clickActionOf('pack-2', { shift: false, command: true }, false) // => { type: 'toggle', id: 'pack-2' }
 * ```
 */
export function clickActionOf(
  id: string,
  modifiers: { readonly shift: boolean; readonly command: boolean },
  isTapAdding: boolean,
): PackAction {
  // Shift reaches for a range
  if (modifiers.shift) {
    return { type: 'range', id }
  }
  return modifiers.command || isTapAdding
    ? { type: 'toggle', id }
    : { type: 'only', id }
}

/** A key the inspector's list answers, and what it does. */
type PackKeyIntent =
  | { readonly kind: 'move'; readonly toId: string; readonly extend: boolean }
  | { readonly kind: 'toggle' }
  | { readonly kind: 'all' }
  | { readonly kind: 'clear' }

/**
 * Reads a key press on a list of packs as an intent: Ctrl or Command with A ticks every pack and Escape clears, and
 * where a pack has the focus (the inspector's list) the arrows move the focus (Shift extends the selection) and Space
 * ticks the pack the focus is on.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param modifiers - Whether Shift and Ctrl or Command are held.
 * @param modifiers.shift - Whether Shift is held.
 * @param modifiers.command - Whether Ctrl or Command is held.
 * @param ids - The ids of the shown packs, in order.
 * @param activeId - The id of the pack the focus is on, or `null` where no pack takes the focus.
 * @returns The intent, or `null` for a key the list does not take.
 *
 * @example
 * ```ts
 * keyIntentOf('ArrowDown', { shift: true, command: false }, ['a', 'b'], 'a') // => { kind: 'move', toId: 'b', extend: true }
 * ```
 */
export function keyIntentOf(
  key: string,
  modifiers: { readonly shift: boolean; readonly command: boolean },
  ids: readonly string[],
  activeId: string | null,
): PackKeyIntent | null {
  const toId = neighbourOf(key, ids, activeId)
  // An arrow key moves the focus, and Shift takes the selection along
  if (toId !== undefined) {
    return { kind: 'move', toId, extend: modifiers.shift }
  }
  // Ctrl or Command with A ticks every shown pack
  if (modifiers.command && key.toLowerCase() === 'a') {
    return { kind: 'all' }
  }
  // Space ticks the pack that has the focus, where a pack has it
  if (key === ' ' && activeId !== null) {
    return { kind: 'toggle' }
  }
  return key === 'Escape' ? { kind: 'clear' } : null
}

/**
 * Finds the pack an arrow key goes to from the pack that has the focus.
 *
 * @param key - The key's name.
 * @param ids - The ids of the shown packs, in order.
 * @param activeId - The id of the pack that has the focus, or `null`.
 * @returns The id of the next or the previous pack, or `undefined` for another key or no focus.
 */
function neighbourOf(
  key: string,
  ids: readonly string[],
  activeId: string | null,
): string | undefined {
  // No pack has the focus, so an arrow has nowhere to go from
  if (activeId === null) {
    return undefined
  }
  const place = ids.indexOf(activeId)
  const steps: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 }
  const step = steps[key]
  return step === undefined
    ? undefined
    : ids[Math.min(ids.length - 1, Math.max(0, place + step))]
}

/** What the inspector's list does with a key press: the actions that move the selection, and the pack that takes the focus. */
interface ListKeyPlan {
  /** The actions to run, in order. */
  readonly actions: readonly PackAction[]
  /** The pack that takes the focus, or `null` when the focus stays where it is. */
  readonly focusId: string | null
}

/**
 * Plans what a key press on the inspector's list does: an arrow moves the focus to the next or the previous pack (and
 * with Shift ticks the range from the anchor, setting the anchor first when there is none), and Space ticks the pack the
 * focus is on.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param modifiers - Whether Shift and Ctrl or Command are held.
 * @param modifiers.shift - Whether Shift is held.
 * @param modifiers.command - Whether Ctrl or Command is held.
 * @param ids - The ids of the shown packs, in order.
 * @param activeId - The id of the pack the focus is on, or `null`.
 * @param anchorId - The pack a range starts from, or `null` when there is none.
 * @returns The plan, or `null` for a key the list does not take, which goes on to the section.
 *
 * @example
 * ```ts
 * listKeyPlanOf('ArrowDown', { shift: false, command: false }, ['a', 'b'], 'a', null) // => { actions: [], focusId: 'b' }
 * ```
 */
export function listKeyPlanOf(
  key: string,
  modifiers: { readonly shift: boolean; readonly command: boolean },
  ids: readonly string[],
  activeId: string | null,
  anchorId: string | null,
): ListKeyPlan | null {
  const intent = keyIntentOf(key, modifiers, ids, activeId)
  // Only an arrow or Space with the focus on a pack is the list's own
  if (
    activeId === null ||
    (intent?.kind !== 'move' && intent?.kind !== 'toggle')
  ) {
    return null
  }
  // Space ticks the pack the focus is on
  if (intent.kind === 'toggle') {
    return { actions: [{ type: 'toggle', id: activeId }], focusId: null }
  }
  // A range needs an anchor, and the pack the keyboard was on is the first one
  const anchor: readonly PackAction[] =
    intent.extend && anchorId === null ? [{ type: 'only', id: activeId }] : []
  const range: readonly PackAction[] = intent.extend
    ? [{ type: 'range', id: intent.toId }]
    : []
  return { actions: [...anchor, ...range], focusId: intent.toId }
}
