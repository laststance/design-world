/** The made-up person the specimen is signed in as: no real name, no real address. */
export const PERSON = {
  name: 'Riley Example',
  email: 'riley@example.com',
  initials: 'RE',
} as const

/** The id of an item of the menu that opens a place (everything but Sign out). */
type PlaceId = 'profile' | 'settings' | 'help'

/** One item of the menu that opens a place. */
interface PlaceItem {
  /** The item's id. */
  readonly id: PlaceId
  /** The words of the item. */
  readonly label: string
}

/** The items between the header and Sign out, in the order the menu lists them. */
export const PLACE_ITEMS: readonly PlaceItem[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'settings', label: 'Settings' },
  { id: 'help', label: 'Help centre' },
]

/** What the sample app remembers. */
interface AccountState {
  /** Whether the person is signed in: the avatar shows when they are, and a Sign in button when they are not. */
  readonly isSignedIn: boolean
  /** The sentence the status line shows: what the last choice did. */
  readonly message: string
}

/** What a reader can do in the sample app. */
type AccountEvent =
  | { readonly type: 'open-place'; readonly id: PlaceId }
  | { readonly type: 'sign-out' }
  | { readonly type: 'sign-in' }

/** The sentence the status line starts with, before anything is chosen. */
export const FIRST_MESSAGE = 'Nothing chosen yet.'

/**
 * Gives the state the sample app starts in.
 *
 * @returns Signed in, and the first message.
 *
 * @example
 * ```ts
 * initialAccountState() // => { isSignedIn: true, message: 'Nothing chosen yet.' }
 * ```
 */
export function initialAccountState(): AccountState {
  return { isSignedIn: true, message: FIRST_MESSAGE }
}

/**
 * Writes the name the avatar button carries for a screen reader: the person, then what the button is.
 *
 * @returns "Riley Example, account menu".
 *
 * @example
 * ```ts
 * avatarNameOf() // => 'Riley Example, account menu'
 * ```
 */
export function avatarNameOf(): string {
  return `${PERSON.name}, account menu`
}

/**
 * The sample app's reducer: an item that opens a place says which place it would open, Sign out swaps the avatar for a
 * Sign in button, and Sign in brings the avatar back.
 *
 * `useReducer` in the specimen calls it for every choice.
 *
 * @param state - The state before the choice.
 * @param event - What the reader chose.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * accountReducer(initialAccountState(), { type: 'sign-out' }).isSignedIn // => false
 * ```
 */
export function accountReducer(
  state: AccountState,
  event: AccountEvent,
): AccountState {
  // Signing out replaces the avatar, so the sentence says where to go back
  if (event.type === 'sign-out') {
    return {
      isSignedIn: false,
      message: 'Signed out. The avatar is replaced by a Sign in button.',
    }
  }
  // Signing in brings the avatar back
  if (event.type === 'sign-in') {
    return {
      isSignedIn: true,
      message: `Signed in as ${PERSON.name}. The avatar is back.`,
    }
  }
  const place = PLACE_ITEMS.find((item) => item.id === event.id)
  return { ...state, message: `${place?.label ?? event.id} would open here.` }
}
