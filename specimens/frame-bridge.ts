import {
  isMessageFrom,
  readSpecimenMessage,
  specimenMessage,
} from '../lib/specimen-messages.ts'

import { isEscapeOfPage } from './escape-key.ts'
import { revealKeyboardFocus } from './focus-reveal.ts'
import { hearLastInput } from './shared/hand-focus.ts'

/** An overlay of a specimen (drawer, dialog or panel) while it is open: Base UI marks an open popup `data-open`. */
const OPEN_OVERLAY = '[data-specimen-overlay][data-open]'

/**
 * A popover of a static specimen while it is open, of the kinds that Escape closes (`auto`, and `hint`): a popover
 * that only its button closes (`manual`, the state that a static specimen's Stop or transcript button holds) takes no
 * Escape. Issue #496: an Escape in the stage closed a static specimen's open popover and left the specimen with it.
 */
const OPEN_POPOVER = ':popover-open:not([popover="manual"])'

/** Where the reader's work in a specimen starts: the element focus moves to when the stage lets the reader in. */
const START = '[data-specimen-start]'

/** The attribute a specimen page carries once it is ready; the still script and the tests wait for it. */
const READY_ATTRIBUTE = 'data-specimen-ready'

/**
 * How long a specimen waits for the browser to paint it. A browser may hold back the frames of a page nobody sees:
 * Safari paints a frame that is scrolled out of sight once in ten seconds, and the stage would wait for two of them.
 */
const PAINT_WAIT_MS = 1000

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
 * @returns Whether an element marked `data-specimen-overlay` is marked open, or a popover that Escape closes is open.
 *
 * @example
 * ```ts
 * hasOpenOverlay(document) // => true while Overlay's drawer is open, or while the HUD panel's settings card is
 * ```
 */
export function hasOpenOverlay(root: ParentNode): boolean {
  return root.querySelector(`${OPEN_OVERLAY}, ${OPEN_POPOVER}`) !== null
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
 * Hears the reader's last input on the page that frames this one, where the press or the key that enters the stage is
 * made, so that the focus the bridge then hands to the specimen says whose it is (`DESIGN.md`, "A focus that a script
 * hands on says whose it is"): a press of the stage drew the keyboard's ring on the first control and scrolled the entry
 * page some 575px to it (`pr608-mi-104`). It listens on the document that holds the page's frame. A page that no stage
 * frames hears nothing, and neither does a page that another site frames: the browser gives such a page no frame
 * element, and its document is not this page's to read.
 *
 * {@link connectSpecimenFrame} calls it once, as it connects the page.
 *
 * @param page - The page's window, its parent's window and the token.
 * @param signal - Stops the hearing when the page disconnects.
 * @returns What a focus on entering should say: true after a key, false after a press, `undefined` before either.
 */
function hearFramingPage(
  page: FramedPage,
  signal: AbortSignal,
): () => boolean | undefined {
  const framingDocument = isFramedByStage(page)
    ? page.view.frameElement?.ownerDocument
    : undefined
  // Only a stage on this page's own origin is heard
  if (framingDocument === undefined) {
    return (): undefined => undefined
  }
  return hearLastInput(framingDocument, signal)
}

/**
 * Moves the focus to where the reader's work starts as they enter the stage, saying whose it is: after a press of the
 * stage it draws no ring and scrolls nothing, after a key it draws the keyboard's ring and lets the browser bring the
 * control into view, the entry page around the frame included (the frame's own window is only part of what the reader
 * sees, so a reveal measured in it alone left the ring under the entry page's foot).
 *
 * @param view - The specimen page's window.
 * @param focusVisible - What the input that entered says: true for a key, false for a press, `undefined` before either.
 */
function focusStart(view: Window, focusVisible: boolean | undefined): void {
  const start = startElementOf(view.document)
  // A specimen that marks no start has nothing to focus
  if (start === null) {
    return
  }
  start.focus({
    // Only a press keeps the page still: a key's focus, or one with no input heard, scrolls as far as the browser needs
    preventScroll: focusVisible === false,
    // Nothing heard yet: no word on the ring, so the browser decides
    ...(focusVisible === undefined ? {} : { focusVisible }),
  })
  revealKeyboardFocus(start)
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
 * Tells whether an animation's target is an element the browser does not draw (`display: none`) or holds in a part
 * whose content it skips: a closed `<details>`, `content-visibility: hidden`, or `content-visibility: auto` while the
 * part is off the screen (the browser's own `checkVisibility({ contentVisibilityAuto: true })`). Firefox and WebKit skip
 * such a part's animations with its layout, so `finished` of an animation inside a closed `<details>`, or inside a part
 * of `content-visibility: auto` below the screen, never settles, and a page that waited for it would never say it is
 * ready (measured on specimen pages in CI's Firefox, WebKit, iPhone and iPad: #501). An element that `visibility:
 * hidden` hides is drawn, though not seen, and its animation ends in every engine, so it is waited for.
 *
 * @param animation - An animation of the specimen page.
 * @returns Whether its target is an element the browser does not render or skips.
 */
function isTargetSkipped(animation: Animation): boolean {
  const effect = animation.effect
  // Only a keyframe effect targeting a DOM element with checkVisibility can be checked
  if (
    effect !== null &&
    'target' in effect &&
    effect.target instanceof Element &&
    typeof effect.target.checkVisibility === 'function'
  ) {
    return !effect.target.checkVisibility({ contentVisibilityAuto: true })
  }
  return false
}

/**
 * Tells whether an animation ends by itself. One that repeats for ever (a spinner, a variant that moves by itself)
 * never does: waiting for it would keep the specimen from ever reporting ready. Neither does one that a scroll or
 * view timeline drives (`animation-timeline: scroll()`), a paused or zero-rate animation (`playState === 'paused'` or
 * `playbackRate === 0`: one paused at its start held a specimen page from ever saying it is ready, in every engine,
 * #501), or an animation of an element the browser does not render or skips ({@link isTargetSkipped}).
 *
 * @param animation - An animation of the specimen page.
 * @returns Whether its end comes.
 */
function endsByItself(animation: Animation): boolean {
  // A paused or zero-rate animation makes no progress and never finishes on its own
  if (animation.playState === 'paused' || animation.playbackRate === 0) {
    return false
  }
  // A scroll timeline and a view timeline have a source element that the scroll moves; a document timeline has none
  if (animation.timeline && 'source' in animation.timeline) {
    return false
  }
  // An animation in a part the browser skips never settles `finished` in Firefox and WebKit
  if (isTargetSkipped(animation)) {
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
 * Waits until the specimen's fonts have loaded, it has painted its first state and every animation it started that
 * ends by itself has ended, so that the frame replacing the still looks like the still from its first frame. An
 * animation that repeats for ever is not waited for.
 *
 * @param view - The specimen page's window.
 */
async function whenSettled(view: Window): Promise<void> {
  await view.document.fonts.ready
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
 * the stage puts the page within the reader's reach and moves focus to where their work starts, with the keyboard's ring
 * only when a key on the framing page entered ({@link hearFramingPage}), but only while the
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
  const focusVisibleOnFramingPage = hearFramingPage(options, listeners.signal)
  // A frame that the stage takes out of the page fires `pagehide` (Chromium, Firefox and WebKit alike): it lets go of
  // the page that held it, whose listeners would otherwise keep this page's whole script world alive after the frame is
  // gone, since nothing unmounts a specimen whose frame the stage replaces
  view.addEventListener(
    'pagehide',
    () => {
      listeners.abort()
    },
    { signal: listeners.signal },
  )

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
        focusStart(view, focusVisibleOnFramingPage())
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
