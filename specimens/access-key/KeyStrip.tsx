import type { ReactElement } from 'react'

import {
  KEYCAP_CLASS,
  KEYCAPS_CLASS,
  STRIP_CLASS,
  STRIP_LABEL_CLASS,
  STRIP_MESSAGE_CLASS,
  STRIP_SEEN_CLASS,
} from './class-names.ts'
import { PHASE_NAMES } from './mnemonic-model.ts'
import type { KeySeen, MnemonicState } from './mnemonic-model.ts'

/** What {@link KeyCaps} draws. */
interface KeyCapsProps {
  /** The key seen, or `null` before any. */
  readonly seen: KeySeen | null
}

/**
 * The keys seen, as key caps: Alt when it was with the letter, then the letter. Before any key it says so in words.
 *
 * The key strip and the state key's samples draw it.
 *
 * @param props - The key seen.
 * @returns The row of key caps.
 *
 * @example
 * ```tsx
 * <KeyCaps seen={{ letter: 'f', hasModifier: true }} />
 * ```
 */
export function KeyCaps({ seen }: KeyCapsProps): ReactElement {
  // Nothing pressed yet: a word, not an empty box
  if (seen === null) {
    return <span className="text-sm text-neutral-300">none yet</span>
  }
  return (
    <span className={KEYCAPS_CLASS}>
      {seen.hasModifier ? <kbd className={KEYCAP_CLASS}>Alt</kbd> : null}
      <kbd className={KEYCAP_CLASS}>{seen.letter.toUpperCase()}</kbd>
    </span>
  )
}

/** What {@link KeyStrip} draws. */
interface KeyStripProps {
  /** The editor's state. */
  readonly state: MnemonicState
}

/**
 * The strip under the window: the key seen, the control it reached, the state's name, and a live region that says in a
 * sentence what the key did. The key seen and the sentence keep the room of the most they ever hold, so that no key moves
 * the on-screen keys under the strip.
 *
 * The specimen draws it under the window, where a reader's eyes stay after a key.
 *
 * @param props - The editor's state.
 * @returns The strip.
 *
 * @example
 * ```tsx
 * <KeyStrip state={state} />
 * ```
 */
export function KeyStrip({ state }: KeyStripProps): ReactElement {
  return (
    <section aria-label="Key and control reached" className={STRIP_CLASS}>
      <div className="flex flex-col gap-1">
        <p className={STRIP_LABEL_CLASS}>Key seen</p>
        <div className={STRIP_SEEN_CLASS} data-seen="">
          <KeyCaps seen={state.seen} />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <p className={STRIP_LABEL_CLASS}>Control reached</p>
        <p className="text-sm text-neutral-50" data-reached="">
          {state.reached ?? 'nothing'}
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <p className={STRIP_LABEL_CLASS}>State</p>
        <p className="text-sm font-semibold text-neutral-50" data-phase="">
          {PHASE_NAMES[state.phase]}
        </p>
      </div>
      <p className={STRIP_MESSAGE_CLASS} data-message="" role="status">
        {state.message}
      </p>
    </section>
  )
}
