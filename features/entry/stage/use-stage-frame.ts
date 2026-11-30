import { useEffect, useEffectEvent, useReducer, useState } from 'react'
import type { RefObject } from 'react'
import { flushSync } from 'react-dom'

import {
  framedSpecimenAddress,
  specimenMessage,
  trustedMessage,
} from '../../../lib/specimen-messages.ts'
import type { SpecimenMessage } from '../../../lib/specimen-messages.ts'

import {
  frameOfVariant,
  frameReducer,
  newFrameToken,
  READY_TIMEOUT_MS,
} from './frame-readiness.ts'
import type { FrameState } from './frame-readiness.ts'

/** The stage's frame as the stage renders it, and what the reader can do with it. */
interface StageFrame {
  readonly state: FrameState
  /** The frame's address (the specimen page with the frame's token), or `null` while there is no frame. */
  readonly address: string | null
  /** Whether the reader entered the frame: until then it is inert, and the stage is one stop for the keyboard. */
  readonly entered: boolean
  /** Lets the reader in: the frame stops being inert and focus moves into it. */
  readonly enter: () => void
  /** Makes the frame inert again, focus staying where it is. */
  readonly leave: () => void
  /** Loads the frame again with a new token, after "Could not load". */
  readonly retry: () => void
}

/**
 * Runs the stage's frame: after hydration it creates a frame for the variant on the stage with a token of its own,
 * replaces the still only when that frame's `ready` (matching variant and token) arrives, and gives up after
 * {@link READY_TIMEOUT_MS} of the page being visible (a hidden tab's wait starts when the tab is shown). It lets
 * the reader in on "Operate the specimen" (or a press on the stage), makes the frame inert again on the frame's
 * `exit` (returning focus to that button) or when focus or a press goes elsewhere.
 *
 * The stage calls it while it renders, with the variant on the stage, whether it waits for Play, and the refs of the
 * frame and of the "Operate the specimen" button, which the stage attaches.
 *
 * @param input - The variant on the stage, its specimen page's address, whether the frame waits for Play, and the
 * two refs.
 * @returns The frame's state and address, whether the reader is in, and the three actions.
 *
 * @example
 * ```ts
 * const frame = useStageFrame({ variantId: 'drawer--overlay', specimenAddress: '/specimens/drawer--overlay', isWaitingForPlay: false, frameRef, operateRef })
 * ```
 */
export function useStageFrame(input: {
  readonly variantId: string | undefined
  readonly specimenAddress: string | undefined
  readonly isWaitingForPlay: boolean
  /** The ref the stage attaches to the `<iframe>`. */
  readonly frameRef: RefObject<HTMLIFrameElement | null>
  /** The ref the stage attaches to "Operate the specimen", where focus returns when the reader leaves with Escape. */
  readonly operateRef: RefObject<HTMLButtonElement | null>
}): StageFrame {
  const [state, dispatch] = useReducer(frameReducer, { phase: 'idle' })
  const [attempt, setAttempt] = useState(0)
  const [entered, setEntered] = useState(false)
  const { variantId, isWaitingForPlay, frameRef, operateRef } = input

  useEffect(() => {
    // No frame without a variant, or while the stage waits for Play
    if (variantId === undefined || isWaitingForPlay) {
      dispatch({ type: 'stop' })
      return undefined
    }
    // A frame is created only in the browser, after hydration, with a token new to it
    const token = newFrameToken((bytes) => crypto.getRandomValues(bytes))
    dispatch({ type: 'load', variantId, token })
    setEntered(false)
    // The wait counts only while the page is visible: a hidden tab paints nothing, so its specimen cannot report
    // ready, and a reader who opens the tab later must not find "Could not load" there
    let timer: ReturnType<typeof setTimeout> | undefined
    const waitWhileVisible = (): void => {
      clearTimeout(timer)
      timer =
        document.visibilityState === 'visible'
          ? setTimeout(() => {
              dispatch({ type: 'timeout', token })
            }, READY_TIMEOUT_MS)
          : undefined
    }
    waitWhileVisible()
    document.addEventListener('visibilitychange', waitWhileVisible)
    return (): void => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', waitWhileVisible)
    }
  }, [variantId, isWaitingForPlay, attempt])

  const leaveWithEscape = (message: SpecimenMessage): void => {
    // Only the frame on the stage can hand focus back
    if (state.phase === 'idle' || message.token !== state.token) {
      return
    }
    flushSync(() => {
      setEntered(false)
    })
    operateRef.current?.focus()
  }

  const onMessage = useEffectEvent((event: MessageEvent): void => {
    const message = trustedMessage(
      event,
      frameRef.current?.contentWindow,
      window.location.origin,
    )
    // Only the protocol's messages from this stage's own frame count
    if (message === null) {
      return
    }
    if (message.type === 'exit') {
      leaveWithEscape(message)
    } else {
      dispatch({ type: 'message', message })
    }
  })

  useEffect(() => {
    window.addEventListener('message', onMessage)
    return (): void => {
      window.removeEventListener('message', onMessage)
    }
  }, [])

  const onOutside = useEffectEvent((event: Event): void => {
    // Focus or a press anywhere but the frame leaves it
    if (event.target !== frameRef.current) {
      setEntered(false)
    }
  })

  useEffect(() => {
    // Only a reader inside the frame can leave it
    if (!entered) {
      return undefined
    }
    document.addEventListener('focusin', onOutside)
    document.addEventListener('pointerdown', onOutside)
    return (): void => {
      document.removeEventListener('focusin', onOutside)
      document.removeEventListener('pointerdown', onOutside)
    }
  }, [entered])

  // The frame as the stage shows it: only one that runs the variant on the stage
  const shown = frameOfVariant(state, variantId)

  const enter = (): void => {
    // There is nothing to operate until the running specimen replaced the still
    if (shown.phase !== 'ready') {
      return
    }
    flushSync(() => {
      setEntered(true)
    })
    frameRef.current?.focus()
    frameRef.current?.contentWindow?.postMessage(
      specimenMessage('enter', shown.variantId, shown.token),
      window.location.origin,
    )
  }

  return {
    state: shown,
    address:
      shown.phase === 'idle' || input.specimenAddress === undefined
        ? null
        : framedSpecimenAddress(input.specimenAddress, shown.token),
    entered,
    enter,
    leave: (): void => {
      setEntered(false)
    },
    retry: (): void => {
      setAttempt((count) => count + 1)
    },
  }
}
