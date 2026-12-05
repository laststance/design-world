import { useEffect, useReducer } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from 'react'

import {
  HOLD_MS,
  initialPhoneKeyState,
  phoneKeyReducer,
} from './phone-key-model.ts'
import type { PhoneActionId, PhoneKeyState } from './phone-key-model.ts'

/** The keys that hold the Action button down: the two that activate a button. */
const HOLD_KEYS: readonly string[] = [' ', 'Enter']

/** The handlers to spread on the Action button of the phone. */
export interface PhoneKeyProps {
  readonly onPointerDown: () => void
  readonly onPointerUp: () => void
  readonly onPointerCancel: () => void
  readonly onPointerLeave: () => void
  readonly onBlur: () => void
  readonly onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void
  readonly onKeyUp: (event: ReactKeyboardEvent<HTMLElement>) => void
  readonly onClick: (event: ReactMouseEvent<HTMLElement>) => void
  readonly onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void
}

/** What {@link usePhoneKey} gives the specimen. */
export interface PhoneKeyControls {
  /** The phone's state. */
  readonly state: PhoneKeyState
  /** The handlers for the Action button: a pointer or a key held down starts the hold, and letting go ends it. */
  readonly keyProps: PhoneKeyProps
  /** Sets the action the key runs. */
  readonly assign: (action: PhoneActionId) => void
  /** Runs the assigned action at once, for a reader who cannot hold a key. */
  readonly runWithoutHold: () => void
}

/**
 * Holds the made-up phone: its state, the timer that decides a hold was long enough, and the handlers that turn a
 * pointer or a key held on the Action button into the start and the end of a hold.
 *
 * The phone variant calls it once when it renders.
 *
 * @returns The phone's state, the key's handlers and the two requests the settings and the fallback button make.
 *
 * @example
 * ```tsx
 * const phone = usePhoneKey()
 * <button {...phone.keyProps}>Action</button>
 * ```
 */
export function usePhoneKey(): PhoneKeyControls {
  const [state, dispatch] = useReducer(
    phoneKeyReducer,
    undefined,
    initialPhoneKeyState,
  )

  // A hold that lasts long enough runs the action; letting go first clears the timer
  useEffect(() => {
    // Only a hold in progress has a timer
    if (state.hold !== 'holding') {
      return undefined
    }
    const timer = window.setTimeout(() => {
      dispatch({ type: 'holdComplete' })
    }, HOLD_MS)
    return (): void => {
      window.clearTimeout(timer)
    }
  }, [state.hold])

  const start = (): void => {
    dispatch({ type: 'holdStart' })
  }
  const release = (): void => {
    dispatch({ type: 'release' })
  }

  return {
    state,
    keyProps: {
      onPointerDown: start,
      onPointerUp: release,
      onPointerCancel: release,
      onPointerLeave: release,
      onBlur: release,
      onKeyDown: (event): void => {
        // A key that repeats while held is the same hold, and any other key is the page's
        if (event.repeat || !HOLD_KEYS.includes(event.key)) {
          return
        }
        event.preventDefault()
        start()
      },
      onKeyUp: (event): void => {
        // Any other key is the page's
        if (!HOLD_KEYS.includes(event.key)) {
          return
        }
        event.preventDefault()
        release()
      },
      // A click with no pointer and no key behind it comes from assistive technology, which cannot hold: it counts as a full hold
      onClick: (event): void => {
        // A real pointer click has a detail of one or more, and its hold was already counted
        if (event.detail === 0) {
          dispatch({ type: 'runWithoutHold' })
        }
      },
      // A long press on a touch screen would open the system's menu, and the hold is the key's
      onContextMenu: (event): void => {
        event.preventDefault()
      },
    },
    assign: (action): void => {
      dispatch({ type: 'assign', action })
    },
    runWithoutHold: (): void => {
      dispatch({ type: 'runWithoutHold' })
    },
  }
}
