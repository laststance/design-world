import type { ToneName } from './button-tones.ts'
import type { EntryLayer } from './consent-model.ts'

/** What the state key shows of a variant: the look of its main button, and whether it has switches to show. */
export interface KeyLook {
  /** The kind of the variant's main button, which the key holds in hover, focus and press. */
  readonly tone: ToneName
  /** The words on that button. */
  readonly label: string
  /** Whether the notice's surface is dark or light, which the samples stand on. */
  readonly surface: 'dark' | 'light'
  /** Whether the variant has switches, which the key then shows off, on and fixed on. */
  readonly hasSwitches: boolean
}

/** What a variant says of itself to the shell that runs it. */
export interface ConsentConfig {
  /** The variant's id, which keys the answer in the tab so that two variants never share one. */
  readonly variantId: string
  /** The layer the variant starts at and "Cookie settings" brings back. */
  readonly entry: EntryLayer
  /** Whether the first layer is a modal dialog that holds the page back until it is answered. */
  readonly blocksPage: boolean
  /** Whether the shell draws the preference dialog, which the variant's first layer or its own start opens. */
  readonly hasPreferenceDialog: boolean
  /** The sentence that says what an answer costs in presses: what accepting takes and what refusing takes. */
  readonly cost: string
  /** What the state key shows of the variant. */
  readonly key: KeyLook
}

/** The start of every key a cookie notice keeps its answer under in the tab. */
const STORAGE_KEY_START = 'dw-cookie-consent'

/**
 * Names the key a variant keeps its answer under, so that the nine variants of one entry, which share one origin, never
 * answer for each other.
 *
 * The consent hook asks for it when the specimen mounts and when the answer changes.
 *
 * @param config - The variant's config.
 * @returns The storage key.
 *
 * @example
 * ```ts
 * storageKeyOf({ variantId: 'cookie-consent-banner--three-button-card' }) // => 'dw-cookie-consent:cookie-consent-banner--three-button-card'
 * ```
 */
export function storageKeyOf(config: Pick<ConsentConfig, 'variantId'>): string {
  return `${STORAGE_KEY_START}:${config.variantId}`
}
