import { useEffect, useEffectEvent, useReducer, useState } from 'react'
import type { RefObject } from 'react'
import { flushSync } from 'react-dom'

import {
  framedSpecimenAddress,
  specimenMessage,
  trustedMessage,
} from '../../../lib/specimen-messages.ts'
import type { SpecimenMessage } from '../../../lib/specimen-messages.ts'

import { giveFrameItsAddress, watchFrameAddress } from './frame-address.ts'
import {
  frameOfVariant,
  frameReducer,
  newFrameToken,
  READY_TIMEOUT_MS,
} from './frame-readiness.ts'
import type { FrameState } from './frame-readiness.ts'
import type { SpecimenReach } from './specimen-reach.ts'
import { useSpecimenReach } from './use-specimen-reach.ts'
import { afterSeenTime } from './visible-wait.ts'

/** What the stage says when its frame could not load, with the buttons that go with it. */
const NOTICE = '.stage-notice'

/**
 * "Leave the specimen", in the label's strip while the reader is inside: a press on it is no press outside the frame,
 * since its own click leaves (and the press takes no focus from the specimen). Leaving on the press's way down would
 * take the control away before its click, and bring "Operate the specimen" under the press, which the click would then
 * take as a way in. The focus never reaches the control, so only a press is looked at here.
 */
const LEAVE_CONTROL = '.stage-leave-button'

/** The stage's frame as the stage renders it, and what the reader can do with it. */
interface StageFrame {
  readonly state: FrameState
  /** The frame's address (the specimen page with the frame's token), or `null` while there is no frame. */
  readonly address: string | null
  /** What a reader can do inside the running specimen: operate it, only scroll it, or nothing (#636). */
  readonly reach: SpecimenReach
  /** Whether the reader entered the frame: until then it is inert, and the stage is one stop for the keyboard. */
  readonly entered: boolean
  /** Lets the reader in: the frame stops being inert and focus moves into it. */
  readonly enter: () => void
  /** Makes the frame inert again, focus staying where it is. */
  readonly leave: () => void
  /**
   * Makes the frame inert again and gives focus to "Operate the specimen", as an Escape inside the specimen does, but
   * without scrolling the page to it: the way out of "Leave the specimen", whose reader keeps their place.
   */
  readonly leaveToOperate: () => void
  /** Loads the frame again with a new token, after "Could not load". */
  readonly retry: () => void
}

/**
 * Gives the token of the frame the stage shows.
 *
 * @param state - Where the frame stands.
 * @returns The token, or `null` without a frame.
 */
function tokenOf(state: FrameState): string | null {
  return state.phase === 'idle' ? null : state.token
}

/**
 * Runs the stage's frame: after hydration it creates a frame for the variant on the stage with a token of its own,
 * replaces the still only when that frame's `ready` (matching variant and token) arrives, and gives up after
 * {@link READY_TIMEOUT_MS} of the stage being on the reader's screen (a hidden tab's wait starts when the tab is
 * shown, and a stage further up or down the page waits for the reader to come to it). It lets
 * the reader in on "Operate the specimen" (or a press on the stage), makes the frame inert again on the frame's
 * `exit` (returning focus to that button while the reader is still in the frame), on "Leave the specimen" (returning
 * focus to it too, without scrolling the page) or when focus or a press goes elsewhere.
 *
 * The stage calls it while it renders, with the variant on the stage, whether it waits for Play, and the refs of the
 * frame and of the "Operate the specimen" button, which the stage attaches.
 *
 * @param input - The variant on the stage, its specimen page's address, whether the frame waits for Play, whether the
 * view is measured, the view's id, and the two refs.
 * @returns The frame's state and address, what a reader can do inside its specimen ({@link useSpecimenReach}), whether
 * the reader is in, and the four actions.
 *
 * @example
 * ```ts
 * const frame = useStageFrame({ variantId: 'drawer--overlay', specimenAddress: '/specimens/drawer--overlay', isWaitingForPlay: false, isViewMeasured: true, viewId: 'drawer-stage-view', frameRef, operateRef })
 * ```
 */
export function useStageFrame(input: {
  readonly variantId: string | undefined
  readonly specimenAddress: string | undefined
  readonly isWaitingForPlay: boolean
  /**
   * Whether the stage's view has been measured: the frame waits for it, since its size follows the view's width and no
   * observer of the page's sizes may run while it loads (Firefox lays a loading page of a frame out early on every
   * turn of one, #542).
   */
  readonly isViewMeasured: boolean
  /** The id of the stage's view, which holds the frame. */
  readonly viewId: string
  /** The ref the stage attaches to the `<iframe>`. */
  readonly frameRef: RefObject<HTMLIFrameElement | null>
  /** The ref the stage attaches to "Operate the specimen", where focus returns when the reader leaves with Escape. */
  readonly operateRef: RefObject<HTMLButtonElement | null>
}): StageFrame {
  const [state, dispatch] = useReducer(frameReducer, { phase: 'idle' })
  const [attempt, setAttempt] = useState(0)
  const [entered, setEntered] = useState(false)
  const {
    variantId,
    isWaitingForPlay,
    isViewMeasured,
    viewId,
    frameRef,
    operateRef,
  } = input

  useEffect(() => {
    // No frame without a variant, while the stage waits for Play, or before its view is measured
    if (variantId === undefined || isWaitingForPlay || !isViewMeasured) {
      dispatch({ type: 'stop' })
      return undefined
    }
    // A frame is created only in the browser, after hydration, with a token new to it
    const token = newFrameToken((bytes) => crypto.getRandomValues(bytes))
    dispatch({ type: 'load', variantId, token })
    setEntered(false)
    const part = document.getElementById(viewId)
    // A stage that renders has its view; without one there is nothing to give up on
    if (part === null) {
      return undefined
    }
    // The wait counts only while the stage is on the reader's screen: elsewhere (a tab in the background, a page
    // opened further down) the browser may paint nothing of the frame, so its specimen cannot report ready, and the
    // reader must not find "Could not load" when they come to it
    return afterSeenTime({ page: document, part }, READY_TIMEOUT_MS, () => {
      dispatch({ type: 'timeout', token })
    })
  }, [variantId, isWaitingForPlay, isViewMeasured, attempt, viewId])

  const activeToken = tokenOf(state)
  // A history-restored frame in WebKit can start at about:blank on mount and load an earlier visit's document later
  useEffect(() => {
    // Watch the newly created frame while it is loading for the current token
    if (state.phase === 'loading' && frameRef.current !== null) {
      return watchFrameAddress(frameRef.current)
    }
    return undefined
  }, [state.phase, activeToken, frameRef])

  // The frame turns inert at once, and focus goes to "Operate the specimen", back in its place: the way out of an Escape
  // inside the specimen, and of "Leave the specimen"
  const leaveFocusingOperate = (focusOptions: FocusOptions): void => {
    flushSync(() => {
      setEntered(false)
    })
    operateRef.current?.focus(focusOptions)
  }

  const leaveWithEscape = (message: SpecimenMessage): void => {
    // Only the frame on the stage can hand focus back
    if (state.phase === 'idle' || message.token !== state.token) {
      return
    }
    // Read before the frame turns inert, which takes focus off it: a reader who went on to another control before the
    // message came has left already, and keeps the focus they gave it
    const isStillInFrame = document.activeElement === frameRef.current
    // Focus comes back to "Operate the specimen" only from the frame the reader leaves; the browser brings the button
    // into view, for a reader on the keyboard
    if (isStillInFrame) {
      leaveFocusingOperate({ preventScroll: false })
    } else {
      flushSync(() => {
        setEntered(false)
      })
    }
  }

  const takeMessage = (message: SpecimenMessage): void => {
    // The frame runs an earlier visit's address: its specimen is there before the frame has loaded to its end
    if (frameRef.current !== null && message.token !== tokenOf(state)) {
      giveFrameItsAddress(frameRef.current)
    }
    const notice = document.getElementById(viewId)?.querySelector(NOTICE)
    const wasInNotice = notice?.contains(document.activeElement) === true
    flushSync(() => {
      dispatch({ type: 'message', message })
    })
    // A frame that becomes ready after all takes "Could not load" away, and with it the button the reader was on: they
    // go on from the one that stands in its place
    if (wasInNotice && !notice.isConnected) {
      operateRef.current?.focus({ preventScroll: true })
    }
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
    // An exit is the reader's Escape inside the specimen, which leaves the frame; the rest tells of its state
    if (message.type === 'exit') {
      leaveWithEscape(message)
    } else {
      takeMessage(message)
    }
  })

  useEffect(() => {
    window.addEventListener('message', onMessage)
    return (): void => {
      window.removeEventListener('message', onMessage)
    }
  }, [])

  const onFocusElsewhere = useEffectEvent((event: FocusEvent): void => {
    // Focus anywhere but the frame leaves it: the reader is inside exactly while the frame holds the focus
    if (event.target !== frameRef.current) {
      setEntered(false)
    }
  })

  const onPressOutside = useEffectEvent((event: PointerEvent): void => {
    const leaveControl = document
      .getElementById(viewId)
      ?.querySelector(LEAVE_CONTROL)
    const isOnLeaveControl =
      event.target instanceof Node &&
      leaveControl?.contains(event.target) === true
    // A press anywhere but the frame leaves it; one on "Leave the specimen" leaves with the control's own click
    if (event.target !== frameRef.current && !isOnLeaveControl) {
      setEntered(false)
    }
  })

  useEffect(() => {
    // Only a reader inside the frame can leave it
    if (!entered) {
      return undefined
    }
    document.addEventListener('focusin', onFocusElsewhere)
    document.addEventListener('pointerdown', onPressOutside)
    return (): void => {
      document.removeEventListener('focusin', onFocusElsewhere)
      document.removeEventListener('pointerdown', onPressOutside)
    }
  }, [entered])

  // The frame as the stage shows it: only one that runs the variant on the stage, and none while the stage waits for
  // Play (the first render after hydration can still hold the frame that the render before it asked for)
  const shown = frameOfVariant(state, isWaitingForPlay ? undefined : variantId)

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

  const address =
    shown.phase === 'idle' || input.specimenAddress === undefined
      ? null
      : framedSpecimenAddress(input.specimenAddress, shown.token)
  // The stage lets the reader in only where there is something to do inside: to operate, or else to scroll
  const reach = useSpecimenReach(frameRef, shown.phase === 'ready', address)

  return {
    state: shown,
    address,
    reach,
    entered,
    enter,
    leave: (): void => {
      setEntered(false)
    },
    leaveToOperate: (): void => {
      // The strip is in the reader's sight: the page stays put, though most of the button may be below the screen's edge
      leaveFocusingOperate({ preventScroll: true })
    },
    retry: (): void => {
      setAttempt((count) => count + 1)
    },
  }
}
