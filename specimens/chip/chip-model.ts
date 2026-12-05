/** The id of one filter chip. */
type FilterId = 'vegetarian' | 'quick' | 'spicy' | 'gluten-free'

/** One filter chip: its id and the words it shows. */
interface FilterChoice {
  /** The chip's id, which a dish's tags name. */
  readonly id: FilterId
  /** The words of the chip. */
  readonly label: string
}

/** The four filter chips, in the order the row shows them. */
export const FILTER_CHOICES: readonly FilterChoice[] = [
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'quick', label: 'Under 30 min' },
  { id: 'spicy', label: 'Spicy' },
  { id: 'gluten-free', label: 'Gluten-free' },
]

/** One made-up dish of the sample list, with the filters it satisfies. */
interface Dish {
  /** The dish's name. */
  readonly name: string
  /** The filters the dish satisfies. */
  readonly tags: readonly FilterId[]
}

/** The made-up dishes the filter chips narrow down. */
const DISHES: readonly Dish[] = [
  { name: 'Lentil stew', tags: ['vegetarian', 'gluten-free'] },
  { name: 'Chili noodles', tags: ['vegetarian', 'quick', 'spicy'] },
  { name: 'Herb omelette', tags: ['vegetarian', 'quick', 'gluten-free'] },
  { name: 'Pepper chicken', tags: ['spicy', 'gluten-free'] },
  { name: 'Mushroom risotto', tags: ['vegetarian'] },
  { name: 'Lemon fish', tags: ['quick', 'gluten-free'] },
]

/** The ingredients the input chips start with. */
const FIRST_INGREDIENTS: readonly string[] = ['Garlic', 'Lemon']

/** The ingredients the suggestion chips offer, in the order they appear. */
const SUGGESTED_INGREDIENTS: readonly string[] = ['Salt', 'Basil', 'Pepper']

/** The most input chips the field holds: a longer row would wrap the page about. */
const MOST_INGREDIENTS = 6

/** What the specimen remembers. */
interface ChipState {
  /** The filter chips that are selected. */
  readonly filters: readonly FilterId[]
  /** The input chips, in the order they were added. */
  readonly ingredients: readonly string[]
  /** The sentence the live region says: what the last press did. */
  readonly message: string
}

/** What a reader can do. */
type ChipEvent =
  | { readonly type: 'toggle'; readonly id: FilterId }
  | { readonly type: 'clear' }
  | { readonly type: 'add'; readonly text: string }
  | { readonly type: 'remove'; readonly name: string }
  | { readonly type: 'remove-last' }
  | { readonly type: 'timer' }
  | { readonly type: 'share' }

/** The sentence the live region starts with, before anything is pressed. */
const FIRST_MESSAGE = 'Nothing pressed yet.'

/**
 * Gives the state the specimen starts in.
 *
 * @returns No filter selected, two ingredients, and the first message.
 *
 * @example
 * ```ts
 * initialChipState().ingredients // => ['Garlic', 'Lemon']
 * ```
 */
export function initialChipState(): ChipState {
  return {
    filters: [],
    ingredients: FIRST_INGREDIENTS,
    message: FIRST_MESSAGE,
  }
}

/**
 * Lists the dishes that satisfy every selected filter chip. With none selected every dish shows.
 *
 * The specimen calls it on every render, so that a chip changes something a reader can see.
 *
 * @param filters - The selected filter chips.
 * @returns The dishes, in the list's own order.
 *
 * @example
 * ```ts
 * dishesFor(['spicy', 'quick']).map((dish) => dish.name) // => ['Chili noodles']
 * ```
 */
export function dishesFor(filters: readonly FilterId[]): readonly Dish[] {
  return DISHES.filter((dish) =>
    filters.every((filter) => dish.tags.includes(filter)),
  )
}

/**
 * Lists the suggestion chips to show: the suggested ingredients that are not in the field yet.
 *
 * @param ingredients - The input chips.
 * @returns The suggestions that would still add something.
 *
 * @example
 * ```ts
 * suggestionsFor(['Salt']) // => ['Basil', 'Pepper']
 * ```
 */
export function suggestionsFor(ingredients: readonly string[]): string[] {
  return SUGGESTED_INGREDIENTS.filter(
    (suggestion) => !hasIngredient(ingredients, suggestion),
  )
}

/**
 * Tells whether an ingredient is in the field, ignoring the case.
 *
 * @param ingredients - The input chips.
 * @param name - The ingredient to look for.
 * @returns Whether a chip has that name.
 *
 * @example
 * ```ts
 * hasIngredient(['Garlic'], 'garlic') // => true
 * ```
 */
function hasIngredient(ingredients: readonly string[], name: string): boolean {
  return ingredients.some(
    (ingredient) => ingredient.toLowerCase() === name.toLowerCase(),
  )
}

/**
 * Writes how many ingredients are left, for the sentence after a removal.
 *
 * @param count - How many chips are in the field.
 * @returns "No ingredients left", "1 ingredient left" or "3 ingredients left".
 *
 * @example
 * ```ts
 * leftOf(1) // => '1 ingredient left'
 * ```
 */
function leftOf(count: number): string {
  // None, one and many each read differently
  if (count === 0) {
    return 'No ingredients left'
  }
  return `${String(count)} ingredient${count === 1 ? '' : 's'} left`
}

/**
 * Writes how many dishes match, for the sentence after a filter chip is pressed.
 *
 * @param count - How many dishes satisfy the filters.
 * @returns "No dish matches", "1 dish matches" or "3 dishes match".
 *
 * @example
 * ```ts
 * matchesOf(1) // => '1 dish matches'
 * ```
 */
function matchesOf(count: number): string {
  // None, one and many each read differently
  if (count === 0) {
    return 'No dish matches'
  }
  return count === 1 ? '1 dish matches' : `${String(count)} dishes match`
}

/**
 * Adds an input chip: trims the text, drops an empty one or one already in the field, and stops at the most the field
 * holds, each with a sentence that says why nothing was added.
 *
 * @param state - The state before the add.
 * @param text - What was typed or suggested.
 * @returns The state after it.
 */
function addIngredient(state: ChipState, text: string): ChipState {
  const name = text.trim()
  // Nothing typed adds nothing
  if (name === '') {
    return { ...state, message: 'Type an ingredient first.' }
  }
  // The same ingredient twice would only repeat a chip
  if (hasIngredient(state.ingredients, name)) {
    return { ...state, message: `${name} is already in the list.` }
  }
  // A full field takes no more
  if (state.ingredients.length >= MOST_INGREDIENTS) {
    return {
      ...state,
      message: `The list holds ${String(MOST_INGREDIENTS)} ingredients. Remove one to add ${name}.`,
    }
  }
  return {
    ...state,
    ingredients: [...state.ingredients, name],
    message: `${name} added. ${String(state.ingredients.length + 1)} in the list.`,
  }
}

/**
 * The specimen's reducer: a filter chip toggles, an input chip is added or removed, an assist chip says what it
 * would do, and a chip that cannot act (Share with an empty list) does nothing but say so.
 *
 * `useReducer` in the specimen calls it for every press.
 *
 * @param state - The state before the press.
 * @param event - What the reader did.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * chipReducer(initialChipState(), { type: 'toggle', id: 'spicy' }).filters // => ['spicy']
 * ```
 */
export function chipReducer(state: ChipState, event: ChipEvent): ChipState {
  // Each kind of press has its own effect on the state
  switch (event.type) {
    case 'toggle': {
      const wasSelected = state.filters.includes(event.id)
      const filters = wasSelected
        ? state.filters.filter((id) => id !== event.id)
        : [...state.filters, event.id]
      const label =
        FILTER_CHOICES.find((choice) => choice.id === event.id)?.label ??
        event.id
      return {
        ...state,
        filters,
        message: `${label} is ${wasSelected ? 'off' : 'on'}. ${matchesOf(dishesFor(filters).length)}.`,
      }
    }
    case 'clear':
      return {
        ...state,
        filters: [],
        message: `Filters cleared. ${matchesOf(DISHES.length)}.`,
      }
    case 'add':
      return addIngredient(state, event.text)
    case 'remove': {
      const ingredients = state.ingredients.filter(
        (ingredient) => ingredient !== event.name,
      )
      return {
        ...state,
        ingredients,
        message: `${event.name} removed. ${leftOf(ingredients.length)}.`,
      }
    }
    case 'remove-last': {
      const last = state.ingredients.at(-1)
      // An empty field has nothing to take off
      if (last === undefined) {
        return state
      }
      return chipReducer(state, { type: 'remove', name: last })
    }
    case 'timer':
      return {
        ...state,
        message: 'A 10 minute timer would start now. Nothing runs here.',
      }
    case 'share':
      return {
        ...state,
        message:
          state.ingredients.length === 0
            ? 'Share is off until the list has an ingredient.'
            : `The list of ${String(state.ingredients.length)} would be shared. Nothing is sent.`,
      }
  }
}
