/** The two ways of signing in through another service that the social login specimens offer. */
export type ProviderId = 'chertwhorl' | 'sso'

/**
 * The four moments of a hand-off to a provider: nothing was pressed, the hand-off is on its way, the provider
 * confirmed who the person is, or the provider refused.
 */
type ProviderPhase = 'idle' | 'loading' | 'handedOff' | 'refused'

/** What a provider button keeps: the moment, which provider it is for, and how the next hand-off ends. */
interface ProviderState {
  /** The moment the hand-off is in. */
  readonly phase: ProviderPhase
  /** The provider the last press was for, or `null` before any press. */
  readonly provider: ProviderId | null
  /** Whether the next hand-off ends in a refusal; the specimen's own control sets it. */
  readonly willRefuse: boolean
}

/** What can happen to a provider button. */
type ProviderAction =
  /** The reader pressed the button of a provider. */
  | { readonly type: 'press'; readonly provider: ProviderId }
  /** The pretend hand-off ended and the provider answered. */
  | { readonly type: 'finish' }
  /** The reader chose how the next hand-off ends. */
  | { readonly type: 'outcome'; readonly willRefuse: boolean }
  /** The page asked the button to go back to rest. */
  | { readonly type: 'reset' }

/** How long the pretend hand-off lasts, in milliseconds: long enough to read the ring and the dimmed label. */
export const PROVIDER_DELAY_MS = 2600

/** How each provider is named in a sentence. */
const PROVIDER_NAMES: Readonly<Record<ProviderId, string>> = {
  chertwhorl: 'Chertwhorl',
  sso: 'single sign-on',
}

/** The page's start: nothing pressed, and the provider will agree. */
export const INITIAL_PROVIDER_STATE: ProviderState = {
  phase: 'idle',
  provider: null,
  willRefuse: false,
}

/**
 * Moves a provider button from one moment to the next. A press while a hand-off is on its way changes nothing, which
 * keeps a second window from opening.
 *
 * @param state - The button as it is.
 * @param action - What happened.
 * @returns The button as it is after, or the same object when nothing changes.
 *
 * @example
 * ```ts
 * providerReducer(INITIAL_PROVIDER_STATE, { type: 'press', provider: 'chertwhorl' }).phase // => 'loading'
 * ```
 */
export function providerReducer(
  state: ProviderState,
  action: ProviderAction,
): ProviderState {
  // Each action is read against the moment the button is in
  switch (action.type) {
    case 'press':
      // A hand-off that is on its way takes no second press
      return state.phase === 'loading'
        ? state
        : { ...state, phase: 'loading', provider: action.provider }
    case 'finish':
      // An answer that comes when no hand-off is on its way is a late one
      if (state.phase !== 'loading') {
        return state
      }
      return { ...state, phase: state.willRefuse ? 'refused' : 'handedOff' }
    case 'outcome':
      return { ...state, willRefuse: action.willRefuse }
    case 'reset':
      return { ...state, phase: 'idle', provider: null }
  }
}

/**
 * Puts a capital letter at the start of a name, for a sentence that begins with it.
 *
 * @param name - The name as it stands in the middle of a sentence.
 * @returns The name with its first letter capital.
 *
 * @example
 * ```ts
 * capitalised('single sign-on') // => 'Single sign-on'
 * ```
 */
function capitalised(name: string): string {
  return `${name.slice(0, 1).toUpperCase()}${name.slice(1)}`
}

/**
 * Says in words what the hand-off is doing, for the live line.
 *
 * @param state - The button as it is.
 * @returns The sentence, or an empty string while nothing happened.
 *
 * @example
 * ```ts
 * providerLine({ phase: 'loading', provider: 'chertwhorl', willRefuse: false }) // => 'Waiting for Chertwhorl…'
 * ```
 */
export function providerLine(state: ProviderState): string {
  const name = PROVIDER_NAMES[state.provider ?? 'chertwhorl']
  // The sentence follows the moment, and a button at rest says nothing
  switch (state.phase) {
    case 'idle':
      return ''
    case 'loading':
      return `Waiting for ${name}…`
    case 'handedOff':
      return `${capitalised(name)} confirmed who you are. A real page opens your account here.`
    // A refusal fits two lines beside its cross, the room the one card keeps for the line (#880: with "Try again, or
    // use another way." it took three, and the card grew 20px under the reader's pointer as the refusal came)
    case 'refused':
      return `${capitalised(name)} did not confirm who you are. Nothing was created.`
  }
}
