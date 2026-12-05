import { useEffect, useEffectEvent, useRef } from 'react'
import type { Dispatch, KeyboardEvent, RefObject, SetStateAction } from 'react'

import { applyKey, feedKeys, keysOfInput } from './time-keys.ts'
import type { SegmentName, TimeState } from './time-model.ts'

/** What {@link useSegmentInput} needs to know about the segment it serves. */
interface SegmentInputOptions {
  /** The field the segment belongs to. */
  readonly state: TimeState
  /** Which part of the time the segment is. */
  readonly segment: SegmentName
  /** Whether the field takes edits. */
  readonly isEditable: boolean
  /** Updates the field: takes the new state or a function of the latest one. */
  readonly onChange: Dispatch<SetStateAction<TimeState>>
  /** Called with the segment that focus moves to. */
  readonly onMoveFocus: (segment: SegmentName) => void
}

/** What {@link useSegmentInput} gives the segment. */
interface SegmentInput {
  /** The ref of the segment's element, which carries the `beforeinput` listener. */
  readonly elementRef: RefObject<HTMLSpanElement | null>
  /** The segment's `keydown` handler. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLSpanElement>) => void
}

/**
 * The input of one segment: its `keydown` handler for a computer's keyboard, and a `beforeinput` listener for a phone's.
 * Both feed what they read to {@link feedKeys} and never let the element change by itself, so that the segment only shows
 * what the field holds. Focus moves to the segment where the last key ended.
 *
 * Every {@link Segment} calls it once.
 *
 * @param options - The field, the part, the mode and the two ways to change the field and the focus.
 * @returns The element's ref and its `keydown` handler.
 *
 * @example
 * ```ts
 * const { elementRef, onKeyDown } = useSegmentInput({ state, segment: 'hour', isEditable: true, onChange, onMoveFocus })
 * ```
 */
export function useSegmentInput({
  state,
  segment,
  isEditable,
  onChange,
  onMoveFocus,
}: SegmentInputOptions): SegmentInput {
  const elementRef = useRef<HTMLSpanElement>(null)

  /**
   * Feeds keys to the field and moves focus to the segment where the last one ended.
   *
   * @param keys - The `key` values, in the order typed.
   */
  const enter = (keys: readonly string[]): void => {
    const reached = feedKeys(state, segment, keys, isEditable)
    onChange(reached.state)
    // Focus goes where the last key ended
    if (reached.segment !== segment) {
      onMoveFocus(reached.segment)
    }
  }

  /**
   * Takes the text a phone's keyboard sends before it lands in the element, which it keeps out of the element.
   *
   * @param event - The `beforeinput` event.
   */
  const takeInput = useEffectEvent((event: InputEvent): void => {
    // An input method still composing text is left to finish
    if (event.isComposing) {
      return
    }
    event.preventDefault()
    enter(keysOfInput(event.inputType, event.data))
  })

  // The browser's own `beforeinput` is listened to, not React's wrapper of it, which some browsers fire another way
  useEffect(() => {
    const element = elementRef.current
    element?.addEventListener('beforeinput', takeInput)
    return (): void => {
      element?.removeEventListener('beforeinput', takeInput)
    }
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>): void => {
    // A shortcut (copy, paste, a browser key) is not a character
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }
    // A key the field does not take is the browser's
    if (!applyKey(state, segment, event.key, isEditable).handled) {
      return
    }
    event.preventDefault()
    enter([event.key])
  }

  return { elementRef, onKeyDown }
}
