/**
 * The messages between an entry page's stage and the specimen page it frames. Both pages are on the site's own
 * origin; each side checks a message's origin and the window it came from before it trusts it.
 *
 * - `ready`: the specimen has hydrated and painted its first state; it carries the token the stage put in the
 *   frame's address, so that the stage ignores a page it did not load.
 * - `exit`: the reader pressed Escape and nothing in the specimen took it; the stage makes the frame inert again.
 * - `enter`: the stage let the reader in. It opens the frame first (takes the `<iframe>`'s `inert` off) and posts the
 *   message after; the specimen then puts its page within the reader's reach and moves focus to where its work starts,
 *   but only while neither the frame element nor anything above it is inert: an `enter` that finds the frame inert (one
 *   posted before the stage opened it, or still on its way when the reader has left again) lets nobody in, and says
 *   nothing.
 */

/** Marks a message as the specimen frame's, so that every other message a page receives is ignored. */
const SPECIMEN_MESSAGE_SOURCE = 'design-world-specimen'

/** The query parameter that carries the stage's token in a framed specimen's address. */
export const TOKEN_PARAMETER = 'token'

/** The kinds of message the stage and the specimen exchange. */
const SPECIMEN_MESSAGE_TYPES = ['ready', 'exit', 'enter'] as const

/** One kind of message between the stage and the specimen. */
type SpecimenMessageType = (typeof SPECIMEN_MESSAGE_TYPES)[number]

/** A message between the stage and a specimen it frames. */
export interface SpecimenMessage {
  readonly source: typeof SPECIMEN_MESSAGE_SOURCE
  readonly type: SpecimenMessageType
  /** The variant the specimen page runs. */
  readonly variantId: string
  /** The token the stage gave the frame in its address. */
  readonly token: string
}

/**
 * Builds a message of the protocol, so that both sides write it the same way.
 *
 * The specimen host calls it for `ready` and `exit`; the stage calls it for `enter`.
 *
 * @param type - What the message says.
 * @param variantId - The variant the frame runs.
 * @param token - The frame's token.
 * @returns The message, ready for `postMessage`.
 *
 * @example
 * ```ts
 * specimenMessage('ready', 'drawer--push', 'a1b2')
 * // => { source: 'design-world-specimen', type: 'ready', variantId: 'drawer--push', token: 'a1b2' }
 * ```
 */
export function specimenMessage(
  type: SpecimenMessageType,
  variantId: string,
  token: string,
): SpecimenMessage {
  return { source: SPECIMEN_MESSAGE_SOURCE, type, variantId, token }
}

/**
 * Tells whether a value is one of the protocol's message types.
 *
 * @param value - Any value.
 * @returns Whether it is `ready`, `exit` or `enter`.
 */
function isMessageType(value: unknown): value is SpecimenMessageType {
  return SPECIMEN_MESSAGE_TYPES.some((type) => type === value)
}

/**
 * Reads a posted message as one of the protocol's, refusing anything else a page may receive (an extension's
 * message, a malformed one).
 *
 * The stage and the specimen host call it on every `message` event, after checking where it came from.
 *
 * @param data - The event's `data`.
 * @returns The message, or `null` when the data is no message of the protocol.
 *
 * @example
 * ```ts
 * readSpecimenMessage({ source: 'design-world-specimen', type: 'exit', variantId: 'drawer--push', token: 'a1' })
 * // => the same message
 * readSpecimenMessage('hello') // => null
 * ```
 */
export function readSpecimenMessage(data: unknown): SpecimenMessage | null {
  // Only an object can be a message of the protocol
  if (typeof data !== 'object' || data === null) {
    return null
  }
  const source: unknown = Reflect.get(data, 'source')
  const type: unknown = Reflect.get(data, 'type')
  const variantId: unknown = Reflect.get(data, 'variantId')
  const token: unknown = Reflect.get(data, 'token')
  const isMessage =
    source === SPECIMEN_MESSAGE_SOURCE &&
    isMessageType(type) &&
    typeof variantId === 'string' &&
    typeof token === 'string'
  return isMessage ? specimenMessage(type, variantId, token) : null
}

/**
 * Tells whether a `message` event came from the expected window on the expected origin: the frame's window for the
 * stage, the parent page's window for the specimen. A message from anywhere else is not the protocol's.
 *
 * @param event - The `message` event.
 * @param expectedSource - The window the message must come from.
 * @param expectedOrigin - The origin it must come from: the page's own.
 * @returns Whether both match.
 *
 * @example
 * ```ts
 * isMessageFrom(event, frame.contentWindow, window.location.origin) // => true for the frame's own messages
 * ```
 */
export function isMessageFrom(
  event: { readonly origin: string; readonly source: unknown },
  expectedSource: unknown,
  expectedOrigin: string,
): boolean {
  return (
    event.origin === expectedOrigin &&
    expectedSource !== null &&
    event.source === expectedSource
  )
}

/**
 * Reads a `message` event as one of the protocol's when it came from the expected window on the expected origin, so
 * that each side handles only its counterpart's messages.
 *
 * The stage calls it on every `message` event, with its frame's window and its own origin.
 *
 * @param event - The `message` event.
 * @param expectedSource - The window the message must come from (`null` while there is none).
 * @param expectedOrigin - The origin it must come from: the page's own.
 * @returns The message, or `null` when it is no message of the protocol or comes from elsewhere.
 *
 * @example
 * ```ts
 * trustedMessage(event, frame.contentWindow, window.location.origin)?.type // => 'ready'
 * ```
 */
export function trustedMessage(
  event: {
    readonly origin: string
    readonly source: unknown
    readonly data: unknown
  },
  expectedSource: unknown,
  expectedOrigin: string,
): SpecimenMessage | null {
  // A message from another window or another origin is not the counterpart's, whatever it says
  if (!isMessageFrom(event, expectedSource, expectedOrigin)) {
    return null
  }
  return readSpecimenMessage(event.data)
}

/**
 * Builds the address the stage gives its frame: the specimen page's address with the frame's token, which the
 * specimen sends back in its `ready` message.
 *
 * The stage calls it each time it creates a frame.
 *
 * @param specimenAddress - The specimen page's address.
 * @param token - A token new to this frame.
 * @returns The address with `?token=`.
 *
 * @example
 * ```ts
 * framedSpecimenAddress('/specimens/drawer--push', 'a1b2') // => '/specimens/drawer--push?token=a1b2'
 * ```
 */
export function framedSpecimenAddress(
  specimenAddress: string,
  token: string,
): string {
  return `${specimenAddress}?${new URLSearchParams({ [TOKEN_PARAMETER]: token }).toString()}`
}
