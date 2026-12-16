/**
 * The attribute that a link (or a box above it) carries to say that moving the page is what the link is for, with the
 * reason as its value: a link of an error summary that takes the reader to the field it names, a dot of a snapping
 * scroller, a link of a table of contents that a scroll spy follows.
 */
const SCROLLS_BY_DESIGN_ATTRIBUTE = 'data-scrolls-by-design'

/** The selector of an element that says its links scroll by design, and says why (an empty reason says nothing). */
const SCROLLS_BY_DESIGN_SELECTOR = `[${SCROLLS_BY_DESIGN_ATTRIBUTE}]:not([${SCROLLS_BY_DESIGN_ATTRIBUTE}=""])`

/** How many frames after a press the page's own jump to a place is watched for: the scroll comes in the first, and an
 * engine that delivers it a frame late has the second. */
const FRAMES_WATCHED = 3

/** How long a browser's async fragment navigation (WebKit's policy IPC under load) is waited for after a press, in ms. */
const HASHCHANGE_WAIT_MS = 500

/** Reader input events that mean the reader moved on from the press, so a late fragment navigation must not pull their scroll back. */
const READER_MOVED_EVENTS = [
  'wheel',
  'touchstart',
  'pointerdown',
  'keydown',
] as const

/** Where one scroller stood: a window (`scroller` is `null`) or a box with its own scrolling. */
interface ScrollOffset {
  /** The window of the document the scroller stands in: the specimen's own, or a page that frames it. */
  readonly view: Window
  /** The box that scrolls, or `null` for the window. */
  readonly scroller: Element | null
  /** Whether the scroller stands in a page that frames the specimen's, whose smooth scroll the jump may set off. */
  readonly isFraming: boolean
  /** How far it was scrolled from the left, in px. */
  readonly left: number
  /** How far it was scrolled from the top, in px. */
  readonly top: number
}

/**
 * Decodes the text of a fragment the way a browser does when the raw text names no element, and leaves a text that is
 * not valid percent-encoding as it is.
 *
 * @param fragment - The text after the `#` of an address.
 * @returns The decoded text, or the text itself when it cannot be decoded.
 */
function decodedFragment(fragment: string): string {
  try {
    return decodeURIComponent(fragment)
  } catch {
    // A lone `%` is no escape: the raw text is the name
    return fragment
  }
}

/**
 * Finds the element that a fragment of an address leads to, by the rules of a browser's own jump to a fragment: the
 * element whose `id` is the fragment, raw or decoded; the whole document for an empty fragment and for `top`, which
 * no element answers to.
 *
 * @param fragment - The text after the `#` of an address.
 * @param doc - The document the address is in.
 * @returns The element the browser would scroll to, or `null` when it would scroll to nothing.
 *
 * @example
 * ```ts
 * targetOfFragment('sp-top', document) // => the element with id="sp-top"
 * targetOfFragment('', document) // => document.documentElement
 * ```
 */
export function targetOfFragment(
  fragment: string,
  doc: Document,
): Element | null {
  const named =
    doc.getElementById(fragment) ??
    doc.getElementById(decodedFragment(fragment))
  // An element that has the name is the target
  if (named !== null) {
    return named
  }
  // The empty fragment and `top` lead to the top of the document
  if (fragment === '' || fragment.toLowerCase() === 'top') {
    return doc.documentElement
  }
  return null
}

/**
 * Tells whether a press is one that opens a link in this page: the main button, no modifier key, and nothing has
 * answered it yet.
 *
 * @param event - The press.
 * @returns Whether it is a plain press.
 */
function isPlainPress(event: MouseEvent): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

/**
 * Tells whether a link is one the page answers with a jump inside itself: it leads to a place of this document and opens
 * here, it stands in no `inert` part, and it does not say that its scroll is the subject.
 *
 * @param link - The link.
 * @returns Whether the page's jump is the answer to a press on it.
 */
function isJumpInsidePage(link: HTMLAnchorElement): boolean {
  const isHere = link.target === '' || link.target === '_self'
  return (
    (link.getAttribute('href') ?? '').startsWith('#') &&
    isHere &&
    !link.matches(SCROLLS_BY_DESIGN_SELECTOR) &&
    link.closest('[inert]') === null
  )
}

/**
 * Tells whether a place is the top of the specimen's page: the document, its body, or the page's own `main`, which is
 * what 397 static specimens call `#sp-top`. A link to it that stands inside it leads nowhere.
 *
 * @param place - The element a fragment leads to.
 * @param doc - The document it is in.
 * @returns Whether the place is the page's top.
 */
function isTopOfPage(place: Element, doc: Document): boolean {
  return (
    place === doc.documentElement ||
    place === doc.body ||
    place.localName === 'main'
  )
}

/**
 * Finds the link a press landed on, when the press is one that the page is to answer with a jump inside itself.
 *
 * @param event - The press.
 * @returns The link, or `null` for any other press.
 */
function fragmentLinkOf(event: MouseEvent): HTMLAnchorElement | null {
  // A press that another handler answered, or that opens the link elsewhere, is not ours
  if (!isPlainPress(event) || !(event.target instanceof Element)) {
    return null
  }
  const link = event.target.closest<HTMLAnchorElement>('a[href]')
  return link !== null && isJumpInsidePage(link) ? link : null
}

/**
 * Reads where every box with its own scrolling around some elements of one document stands: the boxes between each
 * element and the document. The document's own scroller is its window's, which {@link scrollOffsetsAround} reads.
 *
 * @param starts - The elements whose boxes count: the link and the place, or the frame that holds them.
 * @param view - The window of the document they stand in.
 * @returns The offset of each box that scrolls, or has been scrolled, around the starts, each box once.
 */
function boxOffsetsAround(
  starts: readonly Element[],
  view: Window,
): ScrollOffset[] {
  const offsets: ScrollOffset[] = []
  const seen = new Set<Element>()
  // The boxes of each start, from each one up to the document
  for (const start of starts) {
    // Each box above it, up to the document
    for (let box = start.parentElement; box !== null; box = box.parentElement) {
      // The document's own scroller is the window, and a box is read once
      if (box === view.document.scrollingElement || seen.has(box)) {
        continue
      }
      seen.add(box)
      // A box that scrolls, or has been scrolled, is a place the jump can take the page from
      if (
        box.scrollHeight > box.clientHeight ||
        box.scrollWidth > box.clientWidth ||
        box.scrollTop !== 0 ||
        box.scrollLeft !== 0
      ) {
        offsets.push({
          view,
          scroller: box,
          isFraming: false,
          left: box.scrollLeft,
          top: box.scrollTop,
        })
      }
    }
  }
  return offsets
}

/**
 * Reads where the window and every box that scrolls around a link and its place stand, so that a jump to the place can
 * be undone, and does the same in each page that frames the specimen's: a browser's jump inside a frame scrolls the
 * pages above it too (the entry page's stage, smoothly, by up to 661px in WebKit for Change of
 * `check-answers--review-page` and by 260px in Chromium for Cancel of `required-field-indicator--optional-word-after-label`;
 * issue #633). A frame of another origin hides its page (`frameElement` is `null`).
 *
 * @param starts - The elements whose scrollers count: the link and the place, then the frame that holds them.
 * @param view - The window of the document they stand in.
 * @returns For each document from the specimen's up, the window's offset first, then the offset of each box that
 * scrolls around the starts.
 */
function scrollOffsetsAround(
  starts: readonly Element[],
  view: Window,
): ScrollOffset[] {
  const offsets: ScrollOffset[] = [
    {
      view,
      scroller: null,
      isFraming: false,
      left: view.scrollX,
      top: view.scrollY,
    },
    ...boxOffsetsAround(starts, view),
  ]
  const frame = view.frameElement
  const framingView = frame?.ownerDocument.defaultView ?? null
  // A page that frames this one is scrolled by the jump too: its scrollers around the frame are read the same way
  return frame === null || framingView === null
    ? offsets
    : [
        ...offsets,
        ...scrollOffsetsAround([frame], framingView).map((offset) => ({
          ...offset,
          isFraming: true,
        })),
      ]
}

/**
 * Puts every scroller back where it stood, at once (never as a smooth scroll), and leaves alone one of the specimen's
 * page that has not moved. A scroller of a page that frames the specimen's is asked even before it moves: the entry
 * page's root scrolls smoothly, so the jump sets off a smooth scroll that has not moved yet when the hold first looks,
 * and its first step showed for a frame in WebKit (1 to 52px, #633). An instant scroll to the place a scroller stands at
 * calls off its smooth scroll in Chromium, Firefox and WebKit.
 *
 * @param offsets - Where the scrollers stood.
 */
function putScrollersBack(offsets: readonly ScrollOffset[]): void {
  // Each scroller that has moved goes back, and each of a framing page stops
  for (const { view, scroller, isFraming, left, top } of offsets) {
    const reach = scroller ?? view
    const nowLeft = scroller === null ? view.scrollX : scroller.scrollLeft
    const nowTop = scroller === null ? view.scrollY : scroller.scrollTop
    // A scroller of the specimen's page that stands where it stood has nothing to undo
    if (isFraming || nowLeft !== left || nowTop !== top) {
      reach.scrollTo({ left, top, behavior: 'instant' })
    }
  }
}

/**
 * Tells whether a scroll that comes after a press on a link may be the browser's jump to the link's place, the one
 * scroll the hold undoes. Until the press lands (the address takes the place) the jump may still come. Once it has
 * landed, a jump comes only to a place that has a box: Chromium, Firefox and WebKit scroll nowhere for a place with none
 * (a `hidden` element, one that its `:target` rule leaves undrawn, such as the place a Close link leads to so that an
 * open panel's `:target` ends), so a scroll that comes then is the reader's or a script's, and stays (issue #633).
 *
 * @param link - The link that was pressed.
 * @param target - The place it leads to.
 * @param view - The window of the document.
 * @returns Whether the browser may still jump, or has jumped, to the place.
 */
function mayJumpTo(
  link: HTMLAnchorElement,
  target: Element,
  view: Window,
): boolean {
  const hasLanded = view.location.hash === link.hash
  return !hasLanded || target.getClientRects().length > 0
}

/**
 * Watches the next {@link FRAMES_WATCHED} frames and answers each scroll event in them, and each frame too: a smooth
 * scroll of the page around the stage can take its first step after the scroll events of a frame and before the frame
 * is drawn (WebKit, 2px once in 20 presses on an iPhone's page), so each frame puts the scrollers back once more.
 *
 * @param putBack - What a scroll event or a frame calls: it puts the scrollers back, or ends the hold.
 * @param clock - The window whose frames are counted: the outermost page's, which outlives the specimen's frame.
 * @param views - Every window whose scroll events count: the specimen's and those of the pages that frame it.
 * @returns A function that stops the watch early.
 */
function watchScrollFrames(
  putBack: () => void,
  clock: Window,
  views: readonly Window[],
): () => void {
  let isActive = true
  let framesLeft = FRAMES_WATCHED
  const stop = (): void => {
    // Only detach while the watch is still running
    if (!isActive) {
      return
    }
    isActive = false
    // Each window stops listening
    for (const listened of views) {
      listened.removeEventListener('scroll', putBack, true)
    }
  }
  const watch = (): void => {
    // A watch stopped early schedules no more frames
    if (!isActive) {
      return
    }
    putBack()
    framesLeft -= 1
    // The watch ends once the jump has had its frames, or once the put-back has ended the hold
    if (framesLeft <= 0 || !isActive) {
      stop()
      return
    }
    clock.requestAnimationFrame(watch)
  }
  // A scroll event of a box does not bubble, so each window listens while the event travels down
  for (const listened of views) {
    listened.addEventListener('scroll', putBack, true)
  }
  clock.requestAnimationFrame(watch)
  return stop
}

/**
 * Undoes the page's jump to a place before it is drawn: a browser scrolls to the place when the press is answered and
 * tells the page in the scroll events of the next frame, which come before that frame is painted, so that putting the
 * scrollers back there leaves no frame at the place. When an engine delivers the same-document navigation asynchronously
 * after those first frames (as WebKit's navigation policy IPC can under load), a bounded `hashchange` listener restores
 * the scrollers as soon as the navigation lands and watches {@link FRAMES_WATCHED} more frames, while any deliberate
 * reader input cancels it. A press that lands on a place no browser jumps to ({@link mayJumpTo}) ends the hold at once
 * and puts nothing back. The pages that frame the specimen's (the entry page's stage) are held with it, since the jump
 * scrolls them too. The `:target` state of the place, which is the thing the press changes, stays.
 *
 * @param offsets - Where the scrollers stood before the press, in the specimen's document and the pages that frame it.
 * @param mayJump - Whether a scroll that comes now may be the browser's jump to the place.
 * @param view - The window of the specimen's document.
 * @returns A function that cancels both the frame watch and any pending `hashchange` watch.
 */
function keepScrollThroughJump(
  offsets: readonly ScrollOffset[],
  mayJump: () => boolean,
  view: Window,
): () => void {
  const views = [...new Set(offsets.map((offset) => offset.view))]
  // The outermost page counts the frames and the wait: a frame that leaves its page (a move to another page of the
  // site, Back) runs no more frames or timers, and the hold's listeners on the page around it must still end
  const clock = views.at(-1) ?? view
  const putBackTheJump = (): void => {
    // A press that has landed on a place with no jump leaves nothing to undo: the scroll is the reader's
    if (!mayJump()) {
      stopAll()
      return
    }
    putScrollersBack(offsets)
  }
  let stopFrames = watchScrollFrames(putBackTheJump, clock, views)
  let timer: number | null = null
  const stopHashWatch = (): void => {
    view.removeEventListener('hashchange', onHashChange)
    // Detach every reader-input guard attached with the late-navigation watch, in each window
    for (const type of READER_MOVED_EVENTS) {
      // The reader may act in the specimen or in a page that frames it
      for (const listened of views) {
        listened.removeEventListener(type, stopAll, true)
      }
    }
    // Cancel the timeout when the watch ends before the window expires
    if (timer !== null) {
      clock.clearTimeout(timer)
      timer = null
    }
  }
  const stopAll = (): void => {
    stopFrames()
    stopHashWatch()
  }
  const onHashChange = (): void => {
    stopHashWatch()
    stopFrames()
    // The press has landed on a place with no jump: nothing moved for it, so nothing is put back or watched
    if (!mayJump()) {
      return
    }
    // WebKit has already jumped by the time hashchange runs; restore immediately and catch any scroll on the next frames
    putScrollersBack(offsets)
    stopFrames = watchScrollFrames(putBackTheJump, clock, views)
  }
  view.addEventListener('hashchange', onHashChange)
  // Any deliberate reader input cancels the watch so a late hashchange never fights manual scrolling
  for (const type of READER_MOVED_EVENTS) {
    // The reader may act in the specimen or in a page that frames it
    for (const listened of views) {
      listened.addEventListener(type, stopAll, true)
    }
  }
  timer = clock.setTimeout(stopHashWatch, HASHCHANGE_WAIT_MS)
  return stopAll
}

/**
 * Gives the focus back to a link once the browser has jumped to its place: Chromium and Firefox take the focus from a
 * pressed link when they jump to a place that takes no focus, and WebKit never gave it one, so that after Cancel or
 * Create folder (links to the result their `:target` shows) the focus stood on the page body, and a reader who went on
 * with Tab started from the top (issue #657). The link stays where it was, so the focus goes back to it with no scroll.
 * A link that the press took out of sight, and a focus that the place or a script took, are left as they are.
 *
 * @param link - The link that was pressed.
 * @param view - The window of the specimen's document.
 */
function keepFocusOnLink(link: HTMLAnchorElement, view: Window): void {
  let timer: number | null = null
  const giveBack = (): void => {
    view.removeEventListener('hashchange', giveBack)
    // The wait ends with the first answer, the jump's or the timer's
    if (timer !== null) {
      view.clearTimeout(timer)
      timer = null
    }
    const focused = view.document.activeElement
    // Only a focus that fell to the body comes back, and only to a link still drawn
    if (
      (focused === null || focused === view.document.body) &&
      link.isConnected &&
      link.getClientRects().length > 0
    ) {
      link.focus({ preventScroll: true })
    }
  }
  view.addEventListener('hashchange', giveBack)
  timer = view.setTimeout(giveBack, HASHCHANGE_WAIT_MS)
}

/** The places that take the focus when a jump lands on them: one with a `tabindex`, and the controls that take it alone. */
const TAKES_THE_FOCUS =
  '[tabindex], a[href], button, input, select, textarea, summary'

/**
 * Hands the focus to the place of a fragment link pressed again, with no scroll. The host calls off a jump to the fragment
 * already in the address, which would change nothing in `:target`, and so the browser never ran the jump that hands the
 * focus to a place that takes it: the site header's skip link moved the focus past its bar once, and a second Enter left
 * it on the link (#1112). A place that takes no focus keeps the focus where it is, as the jump would.
 *
 * {@link holdFragmentLinks} calls it when it calls off such a press.
 *
 * @param target - The place the fragment names.
 */
function focusPlaceThatTakesIt(target: Element): void {
  const place = target.closest<HTMLElement>(TAKES_THE_FOCUS)
  // Only the place itself takes the focus, never a box round it
  if (place === target) {
    place.focus({ preventScroll: true })
  }
}

/**
 * Keeps a press on a link that leads inside a specimen from scrolling the page, and says how it answers the press.
 *
 * It exists because a made-up application has links with nowhere to go (a menu row, a "Download" in a header, "open the
 * app"), and because a link of a static specimen shows its state by the `:target` of the place it leads to. A browser
 * answers either with a jump that puts the place at the top of the window, so that a link in the middle of a page was
 * thrown by 189 to 1113px and the thing pressed left the screen (the reviews of #242, #264, #265 and #306: 397 static
 * specimens give the links the specimen's own top, `#sp-top`). A reader pressed a link of a picture of an application,
 * and a real one would have opened another page: the page stays and the focus stays on the link.
 *
 * - The specimen's own top (its `main`, the empty place, `top`) that holds the link is a link to nowhere: the press is
 *   called off, and the address does not change.
 * - Any other place in the page, one that holds the link too included, is let be: the address changes and the place
 *   takes its `:target` state, and the scrollers go back to where they stood before the browser's jump is drawn
 *   ({@link keepScrollThroughJump}), those of the entry page that frames the specimen in its stage too
 *   ({@link scrollOffsetsAround}). A place with no box, to which no browser jumps, holds nothing ({@link mayJumpTo}).
 *   The focus stays on the link ({@link keepFocusOnLink}).
 * - A link that says its scroll is the subject (`data-scrolls-by-design` with the reason, on the link itself: an error
 *   summary's link to its field, a dot of a snapping scroller; a mark on a box above it exempts nothing) is left to the
 *   browser, as is a press that
 *   something else already answered, a press with a modifier key or with another button, a link with a `target`, and
 *   a link in an `inert` part.
 *
 * Called by the specimen host once the specimen has mounted (the way {@link revealFocusedElements} is), and undone when the
 * host unmounts.
 *
 * @param view - The window of the specimen's document.
 * @returns The function that takes the listener away.
 *
 * @example
 * ```ts
 * const release = holdFragmentLinks(window)
 * release()
 * ```
 */
export function holdFragmentLinks(view: Window): () => void {
  let stopPendingJump: (() => void) | null = null
  const hold = (event: MouseEvent): void => {
    const link = fragmentLinkOf(event)
    // Nothing for this listener to do for a press that is no jump inside the page
    if (link === null) {
      return
    }
    const target = targetOfFragment(
      (link.getAttribute('href') ?? '').slice(1),
      view.document,
    )
    // A place that no element has is a jump to nowhere: the browser scrolls nothing
    if (target === null) {
      return
    }
    // The page's own top holds the link: nothing changes in `:target`, so call off the jump
    if (isTopOfPage(target, view.document) && target.contains(link)) {
      event.preventDefault()
      return
    }
    // The fragment is already active: nothing changes in `:target`, so call off the jump, and hand the focus over as it would
    if (link.hash !== '' && link.hash === view.location.hash) {
      event.preventDefault()
      focusPlaceThatTakesIt(target)
      return
    }
    // Cancel any previous jump's watch before starting a new one
    stopPendingJump?.()
    // Any other place, one that holds the link too (the group of lines that a blame view's message selects): the browser
    // may take its state, and the scrollers go back before the frame is drawn
    stopPendingJump = keepScrollThroughJump(
      scrollOffsetsAround([link, target], view),
      () => mayJumpTo(link, target, view),
      view,
    )
    keepFocusOnLink(link, view)
  }
  view.document.addEventListener('click', hold)
  return (): void => {
    stopPendingJump?.()
    view.document.removeEventListener('click', hold)
  }
}
