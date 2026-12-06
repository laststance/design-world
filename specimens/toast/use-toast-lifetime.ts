import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { FocusEvent } from 'react'

/** What {@link useToastLifetime} needs. */
interface ToastLifetimeOptions {
  /** Whether a toast is on screen. */
  readonly isShown: boolean
  /** How long the toast stays, in milliseconds, counted only while nothing holds it. */
  readonly durationMs: number
  /** Whether the reader asked for messages to stay until they close them; a held toast has no timer. */
  readonly isHeld: boolean
  /** What identifies the toast on screen, so that a new toast starts its whole time again. */
  readonly restartKey: unknown
  /** Called once when the time is over. */
  readonly onExpire: () => void
}

/** What the hook hands the toast's box. */
interface ToastLifetime {
  /** Whether the pointer or the keyboard holds the toast, so that its timer waits. */
  readonly isPaused: boolean
  /** The handlers to spread on the toast's box. */
  readonly holdProps: {
    readonly onPointerEnter: () => void
    readonly onPointerLeave: () => void
    readonly onFocus: () => void
    readonly onBlur: (event: FocusEvent<HTMLElement>) => void
  }
}

/**
 * Gives a toast its short life: it ends by itself after the time, unless the pointer is over it or the focus is inside
 * it, when the time waits and then goes on from where it stopped. A toast the reader asked to hold has no timer.
 *
 * The three toast specimens call it once each, so that one rule of time holds for all of them.
 *
 * @param options - Whether a toast is shown, its time, whether it is held, its key and what happens at the end.
 * @returns Whether the toast is paused, and the handlers for its box.
 *
 * @example
 * ```tsx
 * const { isPaused, holdProps } = useToastLifetime({ isShown, durationMs: 6000, isHeld: false, restartKey: serial, onExpire })
 * ```
 */
export function useToastLifetime({
  isShown,
  durationMs,
  isHeld,
  restartKey,
  onExpire,
}: ToastLifetimeOptions): ToastLifetime {
  const [isPointerOver, setIsPointerOver] = useState(false)
  const [hasFocus, setHasFocus] = useState(false)
  const remainingMs = useRef(durationMs)
  const isPaused = isPointerOver || hasFocus
  const expire = useEffectEvent(onExpire)

  // A new toast starts with its whole time
  useEffect(() => {
    remainingMs.current = durationMs
  }, [durationMs, restartKey])

  // The time runs only while a toast is shown, not held and not paused; what is left when it stops is kept
  useEffect(() => {
    // No toast, a held one and a paused one have no timer
    if (!isShown || isHeld || isPaused) {
      return undefined
    }
    const startedAt = Date.now()
    const timer = setTimeout(expire, remainingMs.current)
    return (): void => {
      clearTimeout(timer)
      remainingMs.current = Math.max(
        0,
        remainingMs.current - (Date.now() - startedAt),
      )
    }
  }, [isShown, isHeld, isPaused, restartKey])

  return {
    isPaused,
    holdProps: {
      onPointerEnter: (): void => {
        setIsPointerOver(true)
      },
      onPointerLeave: (): void => {
        setIsPointerOver(false)
      },
      onFocus: (): void => {
        setHasFocus(true)
      },
      onBlur: (event): void => {
        // Focus moving between two controls inside the toast keeps it held
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setHasFocus(false)
        }
      },
    },
  }
}
