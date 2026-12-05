import { TOKEN_PARAMETER } from '../lib/specimen-messages.ts'
import { SPECIMEN_STATES } from '../lib/specimen-states.ts'
import type { SpecimenState } from '../lib/specimen-states.ts'

/** What the specimen host hands every specimen. */
export interface SpecimenProps {
  /** The state the specimen starts in: its variant's still state, or the one `?state=` forces. */
  readonly initialState: SpecimenState
}

/** The query parameter that forces a specimen's state (`?state=closed`); the still script uses it. */
const STATE_PARAMETER = 'state'

/** The query parameter that says a page is drawn as the stage frames it, with no frame round it (`?framed`): the recording and its tests use it. */
const FRAMED_PARAMETER = 'framed'

/** The state a specimen falls back to when neither its address nor its variant names one it knows. */
const FALLBACK_STATE: SpecimenState = 'open'

/** What a specimen page reads from its own address. */
interface SpecimenAddress {
  /** The state to start in. */
  readonly state: SpecimenState
  /** The token the stage gave the frame, or `null` when the page is not framed by the stage. */
  readonly token: string | null
  /** Whether the page is drawn as the stage frames it: the stage gave its frame a token, or the address says `?framed`. */
  readonly isFramed: boolean
}

/**
 * Tells whether a value names a state a specimen can start in.
 *
 * @param value - A value from an address or a variant file.
 * @returns Whether it is `open` or `closed`.
 */
function isSpecimenState(value: unknown): value is SpecimenState {
  return SPECIMEN_STATES.some((state) => state === value)
}

/**
 * Reads a specimen page's address: the state it starts in (`?state=`, else its variant's still state), the
 * token the stage gave its frame (`?token=`) and whether it is drawn as the stage frames it (that token, or `?framed`).
 *
 * The specimen host calls it once when it starts, with `location.search` and the variant's `stillState`.
 *
 * @param search - The page address's query (`?state=closed&token=a1`), or an empty string.
 * @param stillState - The variant's still state, from its file.
 * @returns
 * - `state`: the address's state when it names a known one, else the still state when known, else `open`
 * - `token`: the address's token, or `null` without one
 * - `isFramed`: whether the address has a token or `framed`
 *
 * @example
 * ```ts
 * readSpecimenAddress('?state=closed&token=a1', 'open') // => { state: 'closed', token: 'a1', isFramed: true }
 * readSpecimenAddress('', 'open') // => { state: 'open', token: null, isFramed: false }
 * ```
 */
export function readSpecimenAddress(
  search: string,
  stillState: string,
): SpecimenAddress {
  const parameters = new URLSearchParams(search)
  const forcedState = parameters.get(STATE_PARAMETER)
  const ownState = isSpecimenState(stillState) ? stillState : FALLBACK_STATE
  const token = parameters.get(TOKEN_PARAMETER)
  return {
    state: isSpecimenState(forcedState) ? forcedState : ownState,
    token,
    isFramed: token !== null || parameters.has(FRAMED_PARAMETER),
  }
}
