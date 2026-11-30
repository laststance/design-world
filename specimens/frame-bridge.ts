import {
  isMessageFrom,
  readSpecimenMessage,
  specimenMessage,
} from '../lib/specimen-messages.ts'

/** An overlay of a specimen (drawer, dialog or panel) while it is open: Base UI marks an open popup `data-open`. */
const OPEN_OVERLAY = '[data-specimen-overlay][data-open]'

/** Where the reader's work in a specimen starts: the element focus moves to when the stage lets the reader in. */
const START = '[data-specimen-start]'

/** The attribute a specimen page carries once it is ready; the still script and the tests wait for it. */
const READY_ATTRIBUTE = 'data-specimen-ready'

/** The key that closes an open overlay, and leaves the specimen when nothing is open. */
const EXIT_KEY = 'Escape'

/** What {@link connectSpecimenFrame} connects: the specimen page's window, its parent's, and what it runs. */
interface FrameBridgeOptions {
  /** The specimen page's own window. */
  readonly view: Window
  /** The window that frames the page (`window.parent`); the page's own window when nothing frames it. */
  readonly parentWindow: Window
  /** The variant the page runs. */
  readonly variantId: string
  /** The token the stage gave the frame in its address, or `null` when the stage did not frame the page. */
  readonly token: string | null
}

/**
 * Tells whether one of a specimen's overlays is open, so that Escape closes it rather than leaving the specimen.
 *
 * {@link connectSpecimenFrame} calls it at the start of every Escape, before the overlay handles the key.
 *
 * @param root - The specimen page's document.
 * @returns Whether an element marked `data-specimen-overlay` is marked open.
 *
 * @example
 * ```ts
 * hasOpenOverlay(document) // => true while Overlay's drawer is open
 * ```
 */
export function hasOpenOverlay(root: ParentNode): boolean {
  return root.querySelector(OPEN_OVERLAY) !== null
}

/**
 * Finds where the reader's work starts in a specimen: the start control of the open overlay, else the first start
 * control of the page (the first row of the list).
 *
 * {@link connectSpecimenFrame} focuses it when the stage lets the reader in.
 *
 * @param root - The specimen page's document.
 * @returns The element to focus, or `null` when the specimen marks none.
 *
 * @example
 * ```ts
 * startElementOf(document)?.textContent // => 'Close' while Overlay's drawer is open
 * ```
 */
export function startElementOf(root: ParentNode): HTMLElement | null {
  return (
    root.querySelector<HTMLElement>(`${OPEN_OVERLAY} ${START}`) ??
    root.querySelector<HTMLElement>(START)
  )
}

/**
 * Waits until the specimen's fonts have loaded, it has painted its first state and every animation it started has
 * ended, so that the frame replacing the still looks like the still from its first frame.
 *
 * @param view - The specimen page's window.
 */
async function whenSettled(view: Window): Promise<void> {
  await view.document.fonts.ready
  await new Promise<void>((resolve) => {
    view.requestAnimationFrame(() => {
      view.requestAnimationFrame(() => {
        resolve()
      })
    })
  })
  await Promise.allSettled(
    view.document.getAnimations().map(async (animation) => animation.finished),
  )
}

/**
 * Connects a specimen page to the stage that frames it: once the specimen has hydrated and painted, the page is
 * marked ready and posts `ready` with its token; an Escape that no open overlay takes posts `exit`; an `enter` from
 * the stage moves focus to where the reader's work starts. Messages go only to the page's own origin, and only
 * messages from the parent window on that origin are read.
 *
 * The specimen host calls it once its specimen has mounted, and calls the returned function when it unmounts. A page
 * opened in a tab of its own (no parent, no token) is only marked ready.
 *
 * @param options - The page's window, its parent's window, the variant and the frame's token.
 * @returns A function that disconnects the page again.
 *
 * @example
 * ```ts
 * const disconnect = connectSpecimenFrame({ view: window, parentWindow: window.parent, variantId: 'drawer--push', token: 'a1' })
 * ```
 */
export function connectSpecimenFrame(options: FrameBridgeOptions): () => void {
  const { view, parentWindow, variantId, token } = options
  const listeners = new AbortController()
  const ownOrigin = view.location.origin

  const post = (type: 'ready' | 'exit'): void => {
    // Only a page the stage framed, and gave a token, talks to its parent
    if (parentWindow !== view && token !== null) {
      parentWindow.postMessage(
        specimenMessage(type, variantId, token),
        ownOrigin,
      )
    }
  }

  view.addEventListener(
    'keydown',
    (event) => {
      // Captured before the overlay handles it: Escape leaves only when no overlay was open to take it
      if (event.key === EXIT_KEY && !hasOpenOverlay(view.document)) {
        post('exit')
      }
    },
    { capture: true, signal: listeners.signal },
  )

  view.addEventListener(
    'message',
    (event) => {
      const message = readSpecimenMessage(event.data)
      const isEnterFromStage =
        isMessageFrom(event, parentWindow, ownOrigin) &&
        message?.type === 'enter' &&
        message.token === token
      // Only the stage that framed this page lets the reader in
      if (isEnterFromStage) {
        startElementOf(view.document)?.focus()
      }
    },
    { signal: listeners.signal },
  )

  void whenSettled(view).then(() => {
    // A page torn down before it settled announces nothing
    if (!listeners.signal.aborted) {
      view.document.documentElement.setAttribute(READY_ATTRIBUTE, '')
      post('ready')
    }
  })

  return (): void => {
    listeners.abort()
  }
}
