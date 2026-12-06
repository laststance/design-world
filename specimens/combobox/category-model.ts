/** The colours a category can take, each also a word, so that no colour stands alone. */
export type CategoryColor = 'blue' | 'orange' | 'purple' | 'green' | 'pink'

/** One category of the made-up journal. */
export interface Category {
  /** The category's id, unique in the list. */
  readonly id: string
  /** The category's name, at most 30 characters. */
  readonly name: string
  /** The colour of the dot beside the name. */
  readonly color: CategoryColor
  /** How many entries the category holds. */
  readonly count: number
  /** Whether the category is the default one: it cannot be deleted, and a deleted category's entries move to it. */
  readonly isDefault: boolean
}

/** What the journal's category control holds. */
export interface CategoryState {
  /** The categories, in order. */
  readonly categories: readonly Category[]
  /** The id of the category new entries go to. */
  readonly activeId: string
  /** The number the next created category's id takes. */
  readonly nextNumber: number
  /** The sentence the live region says: what the last move did. */
  readonly message: string
}

/** What a reader does to the categories. */
export type CategoryAction =
  | { readonly type: 'select'; readonly id: string }
  | { readonly type: 'create'; readonly name: string }
  | {
      readonly type: 'edit'
      readonly id: string
      readonly name: string
      readonly color: CategoryColor
    }
  | { readonly type: 'delete'; readonly id: string }
  | { readonly type: 'addEntry' }
  | { readonly type: 'reset' }

/** One row of the combobox's list: a category, or the row that creates the typed name. */
export type ComboOption =
  | { readonly kind: 'category'; readonly category: Category }
  | { readonly kind: 'create'; readonly name: string }

/** The longest name a category takes. */
export const CATEGORY_NAME_MAX = 30

/** The colours, in the order the manager offers them and a new category takes them. */
export const CATEGORY_COLORS: readonly CategoryColor[] = [
  'blue',
  'orange',
  'purple',
  'green',
  'pink',
]

/** The state the control starts in: three categories, the default one active. */
const GENERAL: Category = {
  id: 'cat-1',
  name: 'General',
  color: 'blue',
  count: 7,
  isDefault: true,
}

/** The three categories the control starts with. */
const INITIAL_CATEGORIES: readonly Category[] = [
  GENERAL,
  { id: 'cat-2', name: 'Studio', color: 'orange', count: 3, isDefault: false },
  { id: 'cat-3', name: 'Errands', color: 'purple', count: 0, isDefault: false },
]

/**
 * The state the control starts in: General (the default), Studio and Errands, with Studio active.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialCategoryState().activeId // => 'cat-2'
 * ```
 */
export function initialCategoryState(): CategoryState {
  return {
    categories: INITIAL_CATEGORIES,
    activeId: 'cat-2',
    nextNumber: 4,
    message: '',
  }
}

/**
 * Finds the active category.
 *
 * @param state - The state.
 * @returns The category new entries go to.
 *
 * @example
 * ```ts
 * activeCategoryOf(initialCategoryState()).name // => 'Studio'
 * ```
 */
export function activeCategoryOf(state: CategoryState): Category {
  return (
    state.categories.find((category) => category.id === state.activeId) ??
    state.categories[0] ??
    GENERAL
  )
}

/**
 * Writes how many entries there are, with the right noun.
 *
 * @param count - How many.
 * @returns `1 entry`, `3 entries`.
 *
 * @example
 * ```ts
 * entriesIn(3) // => '3 entries'
 * ```
 */
export function entriesIn(count: number): string {
  return `${String(count)} ${count === 1 ? 'entry' : 'entries'}`
}

/**
 * Judges a name for a new or renamed category: it must hold a letter, fit in 30 characters and not repeat another
 * category's name, whatever its case.
 *
 * @param categories - The categories.
 * @param name - The name typed.
 * @param ownId - The id of the category being renamed, which may keep its own name, or `null` for a new one.
 * @returns The reason the name is refused, in words, or `null` when it is taken.
 *
 * @example
 * ```ts
 * nameProblemOf(initialCategoryState().categories, 'studio', null) // => 'A category named “Studio” already exists.'
 * ```
 */
export function nameProblemOf(
  categories: readonly Category[],
  name: string,
  ownId: string | null,
): string | null {
  const trimmed = name.trim()
  // An empty name names nothing
  if (trimmed === '') {
    return 'Type a name first.'
  }
  // A name over the limit does not fit the column that stores it
  if (trimmed.length > CATEGORY_NAME_MAX) {
    return `A name has at most ${String(CATEGORY_NAME_MAX)} characters.`
  }
  const twin = categories.find(
    (category) =>
      category.id !== ownId &&
      category.name.toLowerCase() === trimmed.toLowerCase(),
  )
  return twin === undefined
    ? null
    : `A category named "${twin.name}" already exists.`
}

/**
 * Lists what the combobox's list shows for the words typed: the categories whose names hold the words, then a row that
 * creates the typed name, unless the name is already a category's (whatever its case), is empty or is too long. The row is
 * offered even while other categories match, so that "Work" never stands in the way of "Workout".
 *
 * @param categories - The categories.
 * @param query - The words in the field.
 * @returns The rows, in order.
 *
 * @example
 * ```ts
 * optionsOf(initialCategoryState().categories, 'Health').map((option) => option.kind) // => ['create']
 * ```
 */
export function optionsOf(
  categories: readonly Category[],
  query: string,
): readonly ComboOption[] {
  const words = query.trim()
  const matches = categories
    .filter((category) =>
      category.name.toLowerCase().includes(words.toLowerCase()),
    )
    .map((category): ComboOption => ({ kind: 'category', category }))
  const canCreate =
    words !== '' && nameProblemOf(categories, words, null) === null
  return canCreate ? [...matches, { kind: 'create', name: words }] : matches
}

/**
 * Moves the highlight of the combobox's list for a key: Down and Up step by one and wrap round, Home and End go to the
 * ends.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param count - How many rows the list has.
 * @param current - The row highlighted now, or `-1` for none.
 * @returns The row to highlight, or `null` for a key that does not move the highlight.
 *
 * @example
 * ```ts
 * highlightAfter('ArrowDown', 3, 2) // => 0
 * ```
 */
export function highlightAfter(
  key: string,
  count: number,
  current: number,
): number | null {
  // An empty list has nothing to highlight
  if (count === 0) {
    return null
  }
  const places: Readonly<Record<string, number>> = {
    ArrowDown: (current + 1) % count,
    ArrowUp: current <= 0 ? count - 1 : current - 1,
    Home: 0,
    End: count - 1,
  }
  return places[key] ?? null
}

/**
 * Picks the colour a new category takes: the next one in the order, so that neighbours differ.
 *
 * @param count - How many categories there are.
 * @returns A colour.
 */
function colorForNew(count: number): CategoryColor {
  return CATEGORY_COLORS[count % CATEGORY_COLORS.length] ?? 'blue'
}

/**
 * Takes a category out of the list: its entries move to the default category, and the active category falls back to the
 * default when it was the one deleted. The default category itself cannot be deleted.
 *
 * @param state - The state before.
 * @param id - The category to delete.
 * @returns The state after, or the same state with a sentence when the category is the default or unknown.
 */
function deleteCategory(state: CategoryState, id: string): CategoryState {
  const gone = state.categories.find((category) => category.id === id)
  const fallback = state.categories.find((category) => category.isDefault)
  // The default category stays, and so does a category that is not there
  if (gone === undefined || fallback === undefined || gone.isDefault) {
    return { ...state, message: 'The default category cannot be deleted.' }
  }
  return {
    ...state,
    categories: state.categories
      .filter((category) => category.id !== id)
      .map((category) =>
        category.id === fallback.id
          ? { ...category, count: category.count + gone.count }
          : category,
      ),
    activeId: state.activeId === id ? fallback.id : state.activeId,
    message: `${gone.name} removed. Its ${entriesIn(gone.count)} moved to ${fallback.name}.`,
  }
}

/**
 * Moves the categories on one step.
 *
 * The specimens' components run it for every choice, creation, rename, delete and new entry.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * categoryReducer(initialCategoryState(), { type: 'create', name: 'Health' }).activeId // => 'cat-4'
 * ```
 */
export function categoryReducer(
  state: CategoryState,
  action: CategoryAction,
): CategoryState {
  // One case for each thing a reader can do
  switch (action.type) {
    case 'select': {
      const chosen = state.categories.find(
        (category) => category.id === action.id,
      )
      // A category that is not there cannot be chosen: a list that lost its row may still report it
      return chosen === undefined
        ? state
        : {
            ...state,
            activeId: chosen.id,
            message: `Category: ${chosen.name}.`,
          }
    }
    case 'create': {
      const problem = nameProblemOf(state.categories, action.name, null)
      // A refused name changes nothing, and the sentence says why
      if (problem !== null) {
        return { ...state, message: problem }
      }
      const name = action.name.trim()
      const id = `cat-${String(state.nextNumber)}`
      return {
        ...state,
        categories: [
          ...state.categories,
          {
            id,
            name,
            color: colorForNew(state.categories.length),
            count: 0,
            isDefault: false,
          },
        ],
        activeId: id,
        nextNumber: state.nextNumber + 1,
        message: `Created "${name}" and switched to it.`,
      }
    }
    case 'edit': {
      const problem = nameProblemOf(state.categories, action.name, action.id)
      // A refused name changes nothing, and the sentence says why
      if (problem !== null) {
        return { ...state, message: problem }
      }
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === action.id
            ? { ...category, name: action.name.trim(), color: action.color }
            : category,
        ),
        message: `Saved ${action.name.trim()}.`,
      }
    }
    case 'delete':
      return deleteCategory(state, action.id)
    case 'addEntry':
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === state.activeId
            ? { ...category, count: category.count + 1 }
            : category,
        ),
        message: `Added an entry to ${activeCategoryOf(state).name}.`,
      }
    case 'reset':
      return {
        ...initialCategoryState(),
        message: 'The sample categories are back.',
      }
  }
}
