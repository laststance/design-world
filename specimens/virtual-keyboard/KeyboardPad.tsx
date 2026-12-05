import { useRef, useState } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import {
  CHARACTER_FACE_CLASS,
  FUNCTION_FACE_CLASS,
  KEY_BUTTON_CLASS,
  KEY_ROWS_CLASS,
  PINNED_FACE_CLASS,
  PREVIEW_CLASS,
  TOGGLED_FACE_CLASS,
} from './class-names.ts'
import { moveFocus, stopOf } from './key-navigation.ts'
import type { KeyDirection, KeyPosition } from './key-navigation.ts'
import type { Key, Layout } from './keyboard-layouts.ts'

/** What each key that moves the focus between keys is called by `KeyboardEvent.key`. */
const DIRECTION_BY_KEY: Readonly<Record<string, KeyDirection>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Home: 'home',
  End: 'end',
}

/** What {@link KeyboardPad} needs. */
interface KeyboardPadProps {
  /** The rows of keys to draw. */
  readonly layout: Layout
  /** Called when a key is pressed, with the mouse, a finger, Enter or Space. */
  readonly onPress: (key: Key) => void
}

/**
 * Names a key's place for the map of buttons and for the pressed state.
 *
 * @param position - The key's place.
 * @returns A string that is unique in a layout.
 */
function idOf(position: KeyPosition): string {
  return `${String(position.row)}-${String(position.column)}`
}

/**
 * Picks the face a key shows: a pressed key takes the held-down look, a toggle that is on is light, a function key is
 * dark and a character is mid grey.
 *
 * @param key - The key.
 * @param isHeldDown - Whether a pointer or a key holds it down.
 * @returns The classes of the face.
 */
function faceClassOf(key: Key, isHeldDown: boolean): string {
  // A key held down shows the pressed look, whichever kind it is
  if (isHeldDown && key.isToggled !== true) {
    return PINNED_FACE_CLASS.press
  }
  // A toggle that is on is the light face
  if (key.isToggled === true) {
    return TOGGLED_FACE_CLASS
  }
  return key.isFunction ? FUNCTION_FACE_CLASS : CHARACTER_FACE_CLASS
}

/**
 * The keys of the on-screen keyboard: rows of buttons that stand edge to edge, so that no gap lies between two targets.
 *
 * A mouse press or a tap does not take the focus from the field (the default of the press is cancelled), as on a real
 * device, and the key under a finger is shown magnified above it. The keys are one Tab stop: Tab enters on the key the
 * reader was last on, the arrow keys, Home and End move between keys, and Enter or Space presses.
 *
 * The specimen draws it while the keyboard is raised.
 *
 * @param props - The layout and the handler.
 * @returns The rows of keys.
 *
 * @example
 * ```tsx
 * <KeyboardPad layout={layoutFor(spec)} onPress={pressKey} />
 * ```
 */
export function KeyboardPad({
  layout,
  onPress,
}: KeyboardPadProps): ReactElement {
  // The key the reader was last on: it is the keyboard's one Tab stop
  const [remembered, setRemembered] = useState<KeyPosition>({
    row: 0,
    column: 0,
  })
  // The key that a pointer or a key holds down now, for the pressed look and the magnified copy
  const [heldDown, setHeldDown] = useState<string | null>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const stop = stopOf(layout, remembered)

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    position: KeyPosition,
  ): void => {
    const direction = DIRECTION_BY_KEY[event.key]
    // An arrow key, Home or End moves the focus to another key
    if (direction !== undefined) {
      event.preventDefault()
      buttons.current.get(idOf(moveFocus(layout, position, direction)))?.focus()
      return
    }
    // Enter and Space press the key, and the key looks pressed until they are let go
    if (event.key === 'Enter' || event.key === ' ') {
      setHeldDown(idOf(position))
    }
  }

  return (
    <div className={KEY_ROWS_CLASS} role="group" aria-label="Keys">
      {layout.map((row, rowIndex) => (
        // The rows keep their place when the layer changes, so the index is their identity
        <div className="flex" key={rowIndex}>
          {row.map((key, columnIndex) => {
            const position = { row: rowIndex, column: columnIndex }
            const id = idOf(position)
            const isHeldDown = heldDown === id
            return (
              <button
                aria-label={key.name}
                aria-pressed={key.isToggled ?? undefined}
                className={KEY_BUTTON_CLASS}
                disabled={key.isDisabled}
                key={columnIndex}
                onClick={() => {
                  onPress(key)
                }}
                onFocus={() => {
                  setRemembered(position)
                }}
                onKeyDown={(event) => {
                  handleKeyDown(event, position)
                }}
                onKeyUp={() => {
                  setHeldDown(null)
                }}
                // The press must not take the focus from the field: the field keeps its caret, as on a device
                onMouseDown={(event) => {
                  event.preventDefault()
                }}
                onPointerCancel={() => {
                  setHeldDown(null)
                }}
                onPointerDown={() => {
                  setHeldDown(id)
                }}
                onPointerLeave={() => {
                  setHeldDown(null)
                }}
                onPointerUp={() => {
                  setHeldDown(null)
                }}
                ref={(node) => {
                  // The map holds the buttons that are on the page, so that an arrow key can focus one
                  if (node === null) {
                    buttons.current.delete(id)
                  } else {
                    buttons.current.set(id, node)
                  }
                }}
                style={{ flex: `${String(key.weight)} 1 0%` }}
                tabIndex={
                  position.row === stop.row && position.column === stop.column
                    ? 0
                    : -1
                }
                type="button"
              >
                <span className={faceClassOf(key, isHeldDown)}>
                  {key.label}
                  {isHeldDown && key.showsPreview ? (
                    <span aria-hidden="true" className={PREVIEW_CLASS}>
                      {key.label}
                    </span>
                  ) : null}
                </span>
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
