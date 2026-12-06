import { Fragment } from 'react'
import type { ReactElement } from 'react'

import { KEY_CAP_CLASS, KEYS_CLASS } from './class-names.ts'

/** The name of the key that is drawn as a picture instead of a word. */
const DRAWN_KEY = 'Backspace'

/**
 * The picture of the Backspace key: a tag that points left with a cross in it, drawn for this site because the page's
 * faces have no such character. It is hidden from assistive technology, and the cap holds the key's name in words.
 *
 * @returns The icon.
 *
 * @example
 * ```tsx
 * <BackspaceIcon />
 * ```
 */
function BackspaceIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5-6z" />
      <path d="m12.5 10 4 4m0-4-4 4" />
    </svg>
  )
}

/**
 * One key cap: a `kbd` with an outline of its own. A key drawn as a picture also holds its name in words that only a
 * screen reader reads.
 *
 * The dialog's rows and the key's samples draw their keys with it.
 *
 * @param props - The key's name, as the page writes it.
 * @returns The cap.
 *
 * @example
 * ```tsx
 * <KeyCap name="Shift" />
 * ```
 */
function KeyCap({ name }: { readonly name: string }): ReactElement {
  // The one key that has a picture instead of a word
  if (name === DRAWN_KEY) {
    return (
      <kbd className={KEY_CAP_CLASS}>
        <BackspaceIcon />
        <span className="sr-only">{name}</span>
      </kbd>
    )
  }
  return <kbd className={KEY_CAP_CLASS}>{name}</kbd>
}

/**
 * The keys of one chord, each its own cap, side by side. A screen reader hears "plus" between them, since the page
 * draws no plus sign.
 *
 * @param props - The keys, in the order they are pressed.
 * @returns The chord.
 *
 * @example
 * ```tsx
 * <KeyChord keys={['Ctrl', 'D']} />
 * ```
 */
export function KeyChord({
  keys,
}: {
  readonly keys: readonly string[]
}): ReactElement {
  return (
    <span className={KEYS_CLASS}>
      {keys.map((key, place) => (
        <Fragment key={key}>
          {/* Between two caps a screen reader is told that the keys are held together */}
          {place > 0 ? <span className="sr-only">plus</span> : null}
          <KeyCap name={key} />
        </Fragment>
      ))}
    </span>
  )
}
