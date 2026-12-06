/**
 * The rules of a filtered list, with no DOM in them: which items pass the filters that are in force, which chips the
 * row of applied filters shows and in what order, what the count says, where the focus goes when a chip is removed,
 * and which of the four named states the list is in. The specimen's component draws what these functions return.
 */

/** The id of one group of filters: the facets of the made-up catalogue. */
type FacetId = 'category' | 'colour'

/** One group of filters, with its name and its options in the order the page lists them. */
interface Facet {
  /** The group's id. */
  readonly id: FacetId
  /** The group's name, as the filter rail and the chips say it. */
  readonly label: string
  /** The values the reader can pick, in a fixed order. */
  readonly options: readonly string[]
}

/** The two groups of the catalogue, in the order the rail and the row of chips keep. */
export const FACETS: readonly Facet[] = [
  {
    id: 'category',
    label: 'Category',
    options: ['Lamps', 'Chairs', 'Shelves'],
  },
  { id: 'colour', label: 'Colour', options: ['Black', 'Oak', 'White'] },
]

/** One item of the made-up catalogue. */
interface CatalogueItem {
  /** The item's name. */
  readonly name: string
  /** The item's category. */
  readonly category: string
  /** The item's colour. */
  readonly colour: string
}

/** The twelve items of the catalogue. No shelf is black, so a pair of filters can leave nothing. */
const ITEMS: readonly CatalogueItem[] = [
  { name: 'Desk lamp', category: 'Lamps', colour: 'Black' },
  { name: 'Floor lamp', category: 'Lamps', colour: 'White' },
  { name: 'Reading lamp', category: 'Lamps', colour: 'Oak' },
  { name: 'Night lamp', category: 'Lamps', colour: 'White' },
  { name: 'Stool', category: 'Chairs', colour: 'Oak' },
  { name: 'Armchair', category: 'Chairs', colour: 'Black' },
  { name: 'Dining chair', category: 'Chairs', colour: 'Oak' },
  { name: 'Folding chair', category: 'Chairs', colour: 'White' },
  { name: 'Wall shelf', category: 'Shelves', colour: 'Oak' },
  { name: 'Book shelf', category: 'Shelves', colour: 'White' },
  { name: 'Corner shelf', category: 'Shelves', colour: 'Oak' },
  { name: 'Spice shelf', category: 'Shelves', colour: 'White' },
]

/** One filter in force: a value of a group. */
interface Filter {
  /** The group the filter belongs to. */
  readonly facet: FacetId
  /** The value the filter keeps. */
  readonly value: string
}

/** One of the four named states of the list. */
type FilterPhase = 'none' | 'applied' | 'removed' | 'empty'

/** Everything the list's rules know. */
export interface FilterState {
  /** The filters in force, in the order the reader set them. */
  readonly filters: readonly Filter[]
  /** The sentence that says what the last press did. */
  readonly message: string
  /** Whether the last press removed one filter from several. */
  readonly didRemoveOne: boolean
}

/** What can happen to the list. */
export type FilterAction =
  | { readonly type: 'toggle'; readonly facet: FacetId; readonly value: string }
  | { readonly type: 'remove'; readonly facet: FacetId; readonly value: string }
  | { readonly type: 'clear' }

/** One chip of the row of applied filters. */
export interface Chip {
  /** The chip's id, unique in the row: the group and the value. */
  readonly id: string
  /** The words on the chip: the group's name and the value, as `Colour: Oak`. */
  readonly label: string
  /** The name the remove button has for assistive technology: what pressing it does. */
  readonly removeName: string
  /** The filter the chip stands for. */
  readonly filter: Filter
}

/**
 * Builds the state the list starts in: no filter, so every item shows.
 *
 * The specimen's reducer starts from it.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialFilterState().filters.length // => 0
 * ```
 */
export function initialFilterState(): FilterState {
  return {
    filters: [],
    message: 'No filters are set, so all twelve items show.',
    didRemoveOne: false,
  }
}

/**
 * Tells whether a filter is in force.
 *
 * The checkboxes of the rail call it to draw their ticks, and the reducer to toggle.
 *
 * @param filters - The filters in force.
 * @param facet - The group.
 * @param value - The value.
 * @returns Whether the list holds that filter.
 *
 * @example
 * ```ts
 * isFilterOn([{ facet: 'colour', value: 'Oak' }], 'colour', 'Oak') // => true
 * ```
 */
export function isFilterOn(
  filters: readonly Filter[],
  facet: FacetId,
  value: string,
): boolean {
  return filters.some(
    (filter) => filter.facet === facet && filter.value === value,
  )
}

/**
 * Finds the items that pass the filters in force: within one group an item may have any of the picked values, and it
 * must pass every group that has a pick.
 *
 * The component calls it for the list of results and the count.
 *
 * @param filters - The filters in force.
 * @returns The items that pass, in the catalogue's order.
 *
 * @example
 * ```ts
 * visibleItems([{ facet: 'category', value: 'Lamps' }]).length // => 4
 * ```
 */
export function visibleItems(
  filters: readonly Filter[],
): readonly CatalogueItem[] {
  return ITEMS.filter((item) =>
    FACETS.every((facet) => {
      const picked = filters.filter((filter) => filter.facet === facet.id)
      // A group with no pick keeps every item
      if (picked.length === 0) {
        return true
      }
      return picked.some((filter) => filter.value === item[facet.id])
    }),
  )
}

/**
 * Sorts the filters into the order the chips keep: by group, then by the group's order of options. A chip never moves
 * under the pointer when a neighbour is removed, because the order does not depend on when a filter was set.
 *
 * Every function that lists chips calls it.
 *
 * @param filters - The filters in force.
 * @returns The same filters, in the fixed order.
 *
 * @example
 * ```ts
 * orderedFilters([{ facet: 'colour', value: 'Oak' }, { facet: 'category', value: 'Lamps' }])[0].value // => 'Lamps'
 * ```
 */
function orderedFilters(filters: readonly Filter[]): readonly Filter[] {
  return FACETS.flatMap((facet) =>
    facet.options.flatMap((option) =>
      filters.filter(
        (filter) => filter.facet === facet.id && filter.value === option,
      ),
    ),
  )
}

/**
 * Writes the id of the chip that a filter has: the group and the value.
 *
 * {@link chipsOf} gives every chip its id with it, and {@link rowSlots} finds the place of a removed chip by it.
 *
 * @param facet - The group.
 * @param value - The value.
 * @returns The id, such as `colour:Oak`.
 *
 * @example
 * ```ts
 * chipIdOf('colour', 'Oak') // => 'colour:Oak'
 * ```
 */
function chipIdOf(facet: FacetId, value: string): string {
  return `${facet}:${value}`
}

/**
 * Makes the chips of the row of applied filters, in the fixed order.
 *
 * The component draws one removable chip for each.
 *
 * @param filters - The filters in force.
 * @returns The chips; none while no filter is in force.
 *
 * @example
 * ```ts
 * chipsOf([{ facet: 'colour', value: 'Oak' }])[0].removeName // => 'Remove filter: Oak'
 * ```
 */
export function chipsOf(filters: readonly Filter[]): readonly Chip[] {
  return orderedFilters(filters).map((filter) => {
    const facet = FACETS.find((candidate) => candidate.id === filter.facet)
    return {
      id: chipIdOf(filter.facet, filter.value),
      label: `${facet?.label ?? filter.facet}: ${filter.value}`,
      removeName: `Remove filter: ${filter.value}`,
      filter,
    }
  })
}

/** The room that each chip a press has just removed still holds in the row, by the chip's id: its width in pixels. */
export type HeldRooms = Readonly<Record<string, number>>

/** One place of the row of applied filters: a chip, or the empty room of a chip that a press has just removed. */
type RowSlot =
  | { readonly type: 'chip'; readonly chip: Chip }
  | { readonly type: 'room'; readonly id: string; readonly width: number }

/**
 * Lays out the row of applied filters: a chip at each place of a filter in force, and at the place of a chip that a
 * press has just removed an empty room of its width. Every chip has one place for good (the groups' order, then the
 * options' order), so a removal that leaves its room standing moves no neighbour, and the pointer that pressed the
 * chip's cross is over no other chip's cross. The room is let go when the pointer leaves the row.
 *
 * The row draws one item for each slot.
 *
 * @param chips - The chips of the filters in force, in the fixed order.
 * @param held - The rooms of the chips that a press removed and the row still holds.
 * @returns The slots, in the fixed order: a chip where a filter is in force, else a room where one is held, else nothing.
 *
 * @example
 * ```ts
 * rowSlots(chipsOf([{ facet: 'colour', value: 'Oak' }]), { 'category:Lamps': 89 }).map((slot) => slot.type)
 * // => ['room', 'chip']
 * ```
 */
export function rowSlots(
  chips: readonly Chip[],
  held: HeldRooms,
): readonly RowSlot[] {
  return FACETS.flatMap((facet) =>
    facet.options.flatMap((option): readonly RowSlot[] => {
      const id = chipIdOf(facet.id, option)
      const chip = chips.find((candidate) => candidate.id === id)
      // A filter in force has its chip
      if (chip !== undefined) {
        return [{ type: 'chip', chip }]
      }
      const width = held[id]
      // A chip just removed leaves its room where it stood
      if (width !== undefined) {
        return [{ type: 'room', id, width }]
      }
      return []
    }),
  )
}

/**
 * Says what the count line reads: how many of the items show, or that none do. A polite live region carries it, so that
 * a change of the list somewhere else on the page is told to a screen reader.
 *
 * The component draws it above the results.
 *
 * @param shown - How many items pass the filters.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * countLine(3) // => 'Showing 3 of 12 items'
 * countLine(0) // => 'No results'
 * ```
 */
export function countLine(shown: number): string {
  // Nothing passing is said as its own sentence, not as a count of zero
  if (shown === 0) {
    return 'No results'
  }
  return `Showing ${shown} of ${ITEMS.length} items`
}

/**
 * Says where the focus goes after a chip is removed, so that it never falls to the document: to the chip that now
 * stands where the removed one stood, else the one before it, else the count line.
 *
 * The component calls it when it handles a press on a remove button.
 *
 * @param before - The chips before the removal.
 * @param removedId - The id of the chip that was removed.
 * @returns The id of the chip that gets the focus, or `count` for the count line when no chip is left.
 *
 * @example
 * ```ts
 * focusAfterRemoval(chipsOf(filters), 'colour:Oak') // => 'category:Lamps'
 * ```
 */
export function focusAfterRemoval(
  before: readonly Chip[],
  removedId: string,
): string {
  const index = before.findIndex((chip) => chip.id === removedId)
  const after = before.filter((chip) => chip.id !== removedId)
  const taken = after[index]
  const earlier = after[index - 1]
  // A chip that took the place of the removed one keeps the pointer's aim
  if (taken !== undefined) {
    return taken.id
  }
  // The last chip went: the one before it
  if (earlier !== undefined) {
    return earlier.id
  }
  // No chip is left: the count line says what the list is now
  return 'count'
}

/**
 * The reducer of the list: toggling a filter from the rail, removing one from its chip, clearing them all.
 *
 * The specimen's component hands it to `useReducer`.
 *
 * @param state - The state before the press.
 * @param action - What was pressed.
 * @returns The state after it, with the sentence that says what happened.
 *
 * @example
 * ```ts
 * filterReducer(initialFilterState(), { type: 'toggle', facet: 'colour', value: 'Oak' }).filters.length // => 1
 * ```
 */
export function filterReducer(
  state: FilterState,
  action: FilterAction,
): FilterState {
  // Clearing takes every filter away at once
  if (action.type === 'clear') {
    return {
      filters: [],
      message: 'All filters were cleared, so all twelve items show.',
      didRemoveOne: false,
    }
  }
  const isOn = isFilterOn(state.filters, action.facet, action.value)
  // Turning a filter off, from its chip or from the rail, removes exactly that one constraint
  if (isOn) {
    const filters = state.filters.filter(
      (filter) =>
        !(filter.facet === action.facet && filter.value === action.value),
    )
    return {
      filters,
      message: `Removed the filter ${action.value}.`,
      didRemoveOne: filters.length > 0,
    }
  }
  // A chip's remove press on a filter that is already off changes nothing
  if (action.type === 'remove') {
    return state
  }
  return {
    filters: [...state.filters, { facet: action.facet, value: action.value }],
    message: `Added the filter ${action.value}.`,
    didRemoveOne: false,
  }
}

/**
 * Names the state the list is in.
 *
 * The component writes it on the page as a data attribute, and the key of states names each one.
 *
 * @param state - The state.
 * @returns `empty` while the filters leave nothing, `none` with no filter, `removed` after one of several was taken
 * away, else `applied`.
 *
 * @example
 * ```ts
 * phaseOf(initialFilterState()) // => 'none'
 * ```
 */
export function phaseOf(state: FilterState): FilterPhase {
  // Nothing passing comes first: it is the state that needs a way out
  if (visibleItems(state.filters).length === 0) {
    return 'empty'
  }
  // With no filter in force and every item showing, the list is as it started
  if (state.filters.length === 0) {
    return 'none'
  }
  return state.didRemoveOne ? 'removed' : 'applied'
}
