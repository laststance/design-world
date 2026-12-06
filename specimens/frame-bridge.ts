import {
  isMessageFrom,
  readSpecimenMessage,
  specimenMessage,
} from '../lib/specimen-messages.ts'

import { isEscapeOfPage } from './escape-key.ts'

/** An overlay of a specimen (drawer, dialog or panel) while it is open: Base UI marks an open popup `data-open`. */
const OPEN_OVERLAY = '[data-specimen-overlay][data-open]'

/** Where the reader's work in a specimen starts: the element focus moves to when the stage lets the reader in. */
const START = '[data-specimen-start]'

/** The attribute a specimen page carries once it is ready; the still script and the tests wait for it. */
const READY_ATTRIBUTE = 'data-specimen-ready'

/**
 * How long a specimen waits for the browser to paint it. A browser may hold back the frames of a page nobody sees:
 * Safari paints a frame that is scrolled out of sight once in ten seconds, and the stage would wait for two of them.
 */
const PAINT_WAIT_MS = 1000

/**
 * How long a specimen waits for an image that is still loading. The specimens' images are data addresses and load at
 * once, so this only ends a wait that a lost file would make for ever.
 */
const IMAGE_WAIT_MS = 5000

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
 * control of the page (the control of the list's first row, which every specimen marks).
 *
 * {@link connectSpecimenFrame} focuses it when the stage lets the reader in.
 *
 * @param root - The specimen page's document.
 * @returns The element to focus, or `null` when the specimen marks none.
 *
 * @example
 * ```ts
 * startElementOf(document)?.textContent // => 'Close' while Overlay's drawer is open, 'Quarterly plan' once it is closed
 * ```
 */
export function startElementOf(root: ParentNode): HTMLElement | null {
  return (
    root.querySelector<HTMLElement>(`${OPEN_OVERLAY} ${START}`) ??
    root.querySelector<HTMLElement>(START)
  )
}

/** A specimen page as a frame sees it: its own window, the window that frames it, and the stage's token. */
type FramedPage = Pick<FrameBridgeOptions, 'view' | 'parentWindow' | 'token'>

/**
 * Tells whether a stage frames the page: another window holds it and its address carries the stage's token. A page
 * opened in a tab of its own is the reader's from the start, whatever its address says.
 *
 * {@link holdFramedPage} and {@link connectSpecimenFrame} call it before they take the page out of reach.
 *
 * @param page - The page's window, its parent's window and the token.
 * @returns Whether the page runs inside a stage's frame.
 *
 * @example
 * ```ts
 * isFramedByStage({ view: window, parentWindow: window.parent, token: 'a1' }) // => true inside the stage's frame
 * ```
 */
function isFramedByStage(page: FramedPage): boolean {
  return page.parentWindow !== page.view && page.token !== null
}

/**
 * Puts a specimen page within the reader's reach, or takes it out: while its root is inert, nothing in it can take
 * focus. The stage's own `inert` on the `<iframe>` stops the reader's presses and the Tab key, but not a `focus()`
 * the page calls itself, which an overlay does when it opens and a focus trap does when focus leaves it.
 *
 * @param view - The specimen page's window.
 * @param isWithinReach - Whether the reader is in the specimen.
 */
function setReach(view: Window, isWithinReach: boolean): void {
  view.document.documentElement.toggleAttribute('inert', !isWithinReach)
}

/**
 * Keeps a specimen page that a stage frames out of the reader's reach until they enter it, so that a specimen that
 * opens with an overlay cannot pull focus off the entry page and into the frame while the page loads.
 *
 * The specimen host calls it before its specimen exists, and calls the returned function when it unmounts;
 * {@link connectSpecimenFrame} puts the page within reach when the stage lets the reader in.
 *
 * @param page - The page's window, its parent's window and the token.
 * @returns A function that puts the page back within reach.
 *
 * @example
 * ```ts
 * const release = holdFramedPage({ view: window, parentWindow: window.parent, token: 'a1' })
 * document.documentElement.hasAttribute('inert') // => true inside the stage's frame
 * ```
 */
export function holdFramedPage(page: FramedPage): () => void {
  // A page in a tab of its own is the reader's from the start
  if (!isFramedByStage(page)) {
    return (): void => undefined
  }
  setReach(page.view, false)
  return (): void => {
    setReach(page.view, true)
  }
}

/**
 * Tells whether an animation ends by itself. One that repeats for ever (a spinner, a variant that moves by itself)
 * never does: waiting for it would keep the specimen from ever reporting ready. Neither does one that a scroll or
 * view timeline drives (`animation-timeline: scroll()`): it ends when the reader scrolls to the end, and a page that
 * waited for that would not report ready before a scroll.
 *
 * @param animation - An animation of the specimen page.
 * @returns Whether its end comes.
 */
function endsByItself(animation: Animation): boolean {
  // A scroll timeline and a view timeline have a source element that the scroll moves; a document timeline has none
  if (animation.timeline && 'source' in animation.timeline) {
    return false
  }
  return animation.effect?.getComputedTiming().endTime !== Infinity
}

/**
 * Waits until the browser has painted the specimen, or {@link PAINT_WAIT_MS} where it holds its frames back.
 *
 * @param view - The specimen page's window.
 */
async function whenPainted(view: Window): Promise<void> {
  await new Promise<void>((resolve) => {
    view.setTimeout(resolve, PAINT_WAIT_MS)
    view.requestAnimationFrame(() => {
      view.requestAnimationFrame(() => {
        resolve()
      })
    })
  })
}

/**
 * Waits until every image that the page loads at once has loaded or failed. An image takes part in the size of the box it
 * stands in (a grid track sizes itself by the image's own width), so a look or a still taken before it has loaded shows
 * another layout from one load to the next: the two cards of `aspect-ratio-box--states` were 157px wide in one and 62px
 * in another under load, and the fingerprint of their look flipped (`tests/site/stills.spec.ts`). An image that waits to
 * be scrolled near (`loading="lazy"`) loads when the reader scrolls, and is not waited for.
 *
 * {@link whenSettled} calls it after the fonts, before the first paint is waited for.
 *
 * @param view - The specimen page's window.
 */
async function whenImagesLoaded(view: Window): Promise<void> {
  const loading = [
    ...view.document.querySelectorAll<HTMLImageElement>('img'),
  ].filter(
    // A complete image has nothing to wait for, and a lazy one outside the view would never report
    (image) => !image.complete && image.loading !== 'lazy',
  )
  // Nothing is loading: no timer is started
  if (loading.length === 0) {
    return
  }
  let timer: number | undefined
  await Promise.race([
    Promise.all(
      loading.map(
        async (image) =>
          new Promise<void>((resolve) => {
            // A file that fails to load settles the wait as well: the box it leaves is the one every run draws
            image.addEventListener(
              'load',
              () => {
                resolve()
              },
              { once: true },
            )
            image.addEventListener(
              'error',
              () => {
                resolve()
              },
              { once: true },
            )
          }),
      ),
    ),
    new Promise<void>((resolve) => {
      timer = view.setTimeout(resolve, IMAGE_WAIT_MS)
    }),
  ])
  view.clearTimeout(timer)
}

/**
 * Waits until the specimen's fonts and images have loaded, it has painted its first state and every animation it started
 * that ends by itself has ended, so that the frame replacing the still looks like the still from its first frame. An
 * animation that repeats for ever is not waited for.
 *
 * @param view - The specimen page's window.
 */
async function whenSettled(view: Window): Promise<void> {
  await view.document.fonts.ready
  await whenImagesLoaded(view)
  await whenPainted(view)
  await Promise.allSettled(
    view.document
      .getAnimations()
      .filter(endsByItself)
      .map(async (animation) => animation.finished),
  )
}

/**
 * Connects a specimen page to the stage that frames it: once the specimen has hydrated and painted, the page is
 * marked ready and posts `ready` with its token; an Escape that no open overlay takes posts `exit`; an `enter` from
 * the stage puts the page within the reader's reach and moves focus to where their work starts, but only while the
 * stage still holds its frame open (the frame element, in the page above, not inert): an `enter` still on its way when
 * the reader has left again lets nobody in; when focus goes back to the page that frames it, the page is out of reach
 * again ({@link holdFramedPage} says why). Messages go only to the page's own origin, and only messages from the parent
 * window on that origin are read.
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
      if (isEscapeOfPage(event) && !hasOpenOverlay(view.document)) {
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
      // The frame as the stage holds it now, in the page above on this page's origin (none to read otherwise): an enter
      // still on its way when the reader has left again finds it inert
      const isFrameOpen = view.frameElement?.closest('[inert]') === null
      // Only the stage that framed this page lets the reader in, and only while it holds the frame open
      if (isEnterFromStage && isFrameOpen) {
        setReach(view, true)
        startElementOf(view.document)?.focus()
      }
    },
    { signal: listeners.signal },
  )

  view.addEventListener(
    'blur',
    () => {
      // A task later, because WebKit moves focus to the page that frames this one only once this event is over
      view.setTimeout(() => {
        const isReaderInside =
          isFramedByStage(options) &&
          !view.document.documentElement.hasAttribute('inert')
        // Only a reader inside can leave, and only the stage, on this page's own origin, lets one in: the document of
        // another site's page that frames this one is not this page's to read, and reading it would throw
        if (listeners.signal.aborted || !isReaderInside) {
          return
        }
        // The framing page counts as focused while its frame is: it alone is when this page is not
        const isOnFramingPage =
          parentWindow.document.hasFocus() && !view.document.hasFocus()
        // Focus went back to the page that frames this one, not to another tab or application: the reader left
        if (isOnFramingPage) {
          setReach(view, false)
        }
      }, 0)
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
