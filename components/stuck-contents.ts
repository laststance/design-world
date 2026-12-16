/**
 * The boxes that stick under the top bar as a column of links beside the page's words: Blume's column "On this page"
 * (its aside, which also holds the page's actions), the page tree (Blume's sidebar from 64rem) and the decision page's
 * column. Each sticks inside a container that ends before the page does, above the site's footer.
 */
const STUCK_COLUMNS =
  '[data-blume-toc], [data-blume-nav-drawer], .decision-contents'

/**
 * The boxes that stick under the top bar as one row of links: the section track ("Section track") of an exhibition and
 * of a system, and the decision page's band below 64rem, which is a section track too.
 */
const STUCK_ROWS = '.section-nav'

/** What a box's lines are: its links and controls, and its lines of words. Each is drawn whole or not at all. */
const BOX_LINES = 'a, button, summary, p, h2, h3, h4'

/** The top bar, whose foot is the line that no stuck box is drawn above. */
const TOP_BAR = '.site-header'

/**
 * The mark of a box cut at the bar's foot, with the length cut from its top in `--stuck-cut`. `theme.css` draws it. The
 * name is the module's own, so that no other part of a page is cut by its rule.
 */
const CUT_MARK = 'data-stuck-cut'

/**
 * The mark of a row's container that is given room at its end, the length in `--stuck-room`. `theme.css` lays it out.
 */
const ROOM_MARK = 'data-stuck-room'

/** The router's event once a page is in place, the first load included. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/** How far a box may stand off a line and still count as on it: a scroll can leave a fraction of a pixel. */
const PLACE_TOLERANCE_PX = 1

/** Where a box or one of its lines stands, in px from the top of the window. */
interface LineBox {
  readonly top: number
  readonly bottom: number
}

/** The focused line of a box, and how far its focus ring reaches above it, in px. */
interface FocusedLine extends LineBox {
  readonly ring: number
}

/** Where a row of links and its container stand, in px, which {@link roomOf} reads. */
interface RowAtTheEnd {
  /** The foot of the top bar, from the top of the window. */
  readonly barFoot: number
  /** The row's own height. */
  readonly rowHeight: number
  /** The row's margin under it, which its sticky box keeps inside the container too. */
  readonly rowMarginBottom: number
  /** Where the container's content ends now, from the top of the window, with the room it has been given. */
  readonly containerContentBottom: number
  /** The room the container has been given so far. */
  readonly currentRoom: number
  /** How much farther the page scrolls before its end. */
  readonly scrollToEnd: number
}

/**
 * Works out how much of a column to cut from its top at the bar's foot: the end of its container pushes it up behind the
 * bar at the page's end, where its links showed faint through the bar's glass and took no press there (#883, #981,
 * #1011). The cut ends at the bar's foot, or at the foot of a line that the bar's foot crosses, so that no line is drawn
 * in part; a box with no line left under the cut is cut whole. The focused line's ring is never cut.
 *
 * {@link cutStuckBoxes} calls it for each box it judges, once a frame while the page scrolls.
 *
 * @param box - Where the box stands.
 * @param lines - Where each of its lines stands; a line with no height is left out by the caller.
 * @param barFoot - The foot of the top bar.
 * @param focused - The box's focused line, when the focus is in the box, or `null`.
 * @returns The length to cut from the box's top, in px: 0 for a box in its place, the box's height for one cut whole.
 *
 * @example
 * ```ts
 * cutOf({ top: 64, bottom: 531 }, lines, 64, null) // => 0: the column stands in its place
 * cutOf({ top: -191, bottom: 276 }, [{ top: 154, bottom: 186 }], 64, null) // => 255: cut at the bar's foot
 * cutOf({ top: 0, bottom: 300 }, [{ top: 40, bottom: 72 }, { top: 72, bottom: 104 }], 64, null) // => 72
 * ```
 */
export function cutOf(
  box: LineBox,
  lines: readonly LineBox[],
  barFoot: number,
  focused: FocusedLine | null,
): number {
  const height = box.bottom - box.top
  // A box at the bar's foot or below it is drawn whole
  if (box.top >= barFoot - PLACE_TOLERANCE_PX) {
    return 0
  }
  // A line that the bar's foot crosses is cut whole, so the cut goes down to its foot
  const edge = Math.max(
    barFoot,
    ...lines
      .filter(
        (line) =>
          line.top < barFoot - PLACE_TOLERANCE_PX && line.bottom > barFoot,
      )
      .map((line) => line.bottom),
  )
  const isAnyLineLeft = lines.some(
    (line) => line.top >= edge - PLACE_TOLERANCE_PX,
  )
  // A box whose every line is cut is cut whole: no strip of its ground stays under the bar
  if (!isAnyLineLeft) {
    return height
  }
  // The focused line keeps its ring, which reaches above it into the line before
  const ringEdge =
    focused !== null && focused.top >= barFoot
      ? Math.max(barFoot, focused.top - focused.ring)
      : edge
  return Math.min(height, Math.min(edge, ringEdge) - box.top)
}

/**
 * Works out the room a row of links lacks at the end of its container, so that at the page's end the row holds whole at
 * the bar's foot while the page's foot passes under it: the end of its container pushed the section track up behind the
 * bar at an exhibition's and a system's end in a window 720px high or less, its pills cut and a press on their tops
 * opening a link of the bar (#1067, #1075). Measured at any place of the scroll: the container's content ends as much
 * higher at the page's end as the page has still to scroll.
 *
 * {@link giveRowsTheirRoom} calls it for each row that sticks, when a page arrives, when the window changes size and once
 * a frame while the page scrolls.
 *
 * @param row - Where the row and its container stand, and the room given so far.
 * @returns The room to give the container, in px: 0 for a row that stands whole at the page's end without any.
 *
 * @example
 * ```ts
 * // An exhibition at 1280x720: its container's content ends at 94px at the page's end, under a bar of 0..64px
 * roomOf({ barFoot: 64, rowHeight: 54, rowMarginBottom: 0, containerContentBottom: 394, currentRoom: 0, scrollToEnd: 300 }) // => 24
 * roomOf({ barFoot: 64, rowHeight: 54, rowMarginBottom: 0, containerContentBottom: 900, currentRoom: 0, scrollToEnd: 300 }) // => 0
 * ```
 */
export function roomOf(row: RowAtTheEnd): number {
  const contentBottomAtTheEnd =
    row.containerContentBottom - row.currentRoom - row.scrollToEnd
  const lacking =
    row.barFoot + row.rowHeight + row.rowMarginBottom - contentBottomAtTheEnd
  // A whole pixel, so that a row never stands a fraction of one behind the bar
  return Math.max(0, Math.ceil(lacking))
}

/**
 * Reads the line of the top bar's foot, which no stuck box is drawn above.
 *
 * @param page - The page.
 * @returns The bar's foot, in px from the top of the window; 0 on a page with no bar.
 */
function barFootOf(page: Document): number {
  return page.querySelector(TOP_BAR)?.getBoundingClientRect().bottom ?? 0
}

/**
 * Says whether a box sticks at the window's width: it is drawn and its position is sticky (a track is static below
 * 40rem, the band is not drawn from 64rem).
 *
 * @param browserWindow - The window whose page holds the box.
 * @param box - The box.
 * @returns Whether the box is drawn and sticks.
 */
function sticks(browserWindow: Window, box: Element): boolean {
  return (
    box.getClientRects().length > 0 &&
    browserWindow.getComputedStyle(box).position === 'sticky'
  )
}

/**
 * Reads where a box's focused line stands and how far its focus ring reaches above it (the outline and its offset).
 *
 * @param browserWindow - The window whose page holds the box.
 * @param box - The box.
 * @returns The focused line, or `null` when the focus is not in the box.
 */
function focusedLineOf(
  browserWindow: Window,
  box: Element,
): FocusedLine | null {
  const focused = browserWindow.document.activeElement
  // Only a focus inside the box has a ring that the box could cut
  if (focused === null || !box.contains(focused) || focused === box) {
    return null
  }
  const place = focused.getBoundingClientRect()
  return {
    top: place.top,
    bottom: place.bottom,
    ring: ringOf(browserWindow, focused),
  }
}

/**
 * Reads how far an element's focus ring reaches out of its box: the outline and the offset outside it, none for an
 * element that draws no outline, whatever width the browser reports for an outline of style `none` (a browser may report
 * the width the outline was given, `medium`, 3px, for a link a press focused, which draws none). {@link focusedLineOf}
 * and {@link revealFocusedLine} read it.
 *
 * @param browserWindow - The window whose page holds the element.
 * @param element - The element that has the focus.
 * @returns The reach of the ring, in px.
 */
function ringOf(browserWindow: Window, element: Element): number {
  const style = browserWindow.getComputedStyle(element)
  // An outline of style none draws nothing, so it reaches nowhere
  if (style.outlineStyle === 'none') {
    return 0
  }
  return pxOf(style.outlineWidth) + Math.max(0, pxOf(style.outlineOffset))
}

/**
 * Reads a length of a computed style in px, a missing one as 0.
 *
 * @param length - The computed value, such as `8px`.
 * @returns The length, in px.
 */
function pxOf(length: string): number {
  return Number.parseFloat(length) || 0
}

/**
 * Measures the room a row of links lacks at its container's end, from where the row and its container stand now
 * ({@link roomOf}); a row that does not stick at the window's width lacks none.
 *
 * {@link giveRowsTheirRoom} calls it for each row.
 *
 * @param browserWindow - The window whose page holds the row.
 * @param row - The row.
 * @param container - The row's container, which takes the room.
 * @returns The room the container is to have, in px.
 */
function roomOfRow(
  browserWindow: Window,
  row: HTMLElement,
  container: HTMLElement,
): number {
  // A row that is static or undrawn at this width is pushed by nothing
  if (!sticks(browserWindow, row)) {
    return 0
  }
  const page = browserWindow.document
  const containerStyle = browserWindow.getComputedStyle(container)
  return roomOf({
    barFoot: barFootOf(page),
    rowHeight: row.getBoundingClientRect().height,
    rowMarginBottom: pxOf(browserWindow.getComputedStyle(row).marginBottom),
    containerContentBottom:
      container.getBoundingClientRect().bottom -
      pxOf(containerStyle.paddingBottom) -
      pxOf(containerStyle.borderBottomWidth),
    currentRoom: pxOf(container.style.getPropertyValue('--stuck-room')),
    scrollToEnd: Math.max(
      0,
      page.documentElement.scrollHeight -
        browserWindow.innerHeight -
        browserWindow.scrollY,
    ),
  })
}

/**
 * Writes a container's room where it changed: the mark and the length (`theme.css` lays them out), or neither for no room.
 *
 * {@link giveRowsTheirRoom} calls it for each row's container.
 *
 * @param container - The container.
 * @param room - The room it is to have, in px.
 * @returns Whether the room changed.
 */
function writeRoom(container: HTMLElement, room: number): boolean {
  // Only a change is written, so that a frame that moves nothing lays nothing out again
  if (
    Math.abs(room - pxOf(container.style.getPropertyValue('--stuck-room'))) <
    PLACE_TOLERANCE_PX / 2
  ) {
    return false
  }
  // A container with no room lacking keeps neither the mark nor the length
  if (room === 0) {
    container.removeAttribute(ROOM_MARK)
    container.style.removeProperty('--stuck-room')
    return true
  }
  container.setAttribute(ROOM_MARK, '')
  container.style.setProperty('--stuck-room', `${String(room)}px`)
  return true
}

/**
 * Gives each row of links that sticks the room its container lacks at its end, and takes it back from a row that no
 * longer sticks. The room is padding at the foot of the container's last child, taken back by the container's negative
 * margin (`theme.css`), so that nothing on the page moves and the browser's own sticky positioning holds the row, in the
 * frame of the scroll.
 *
 * {@link judgeStuckBoxes} calls it before it cuts the boxes.
 *
 * @param browserWindow - The window whose page holds the rows.
 * @returns Whether a container's room changed, which moves the rows: the boxes are judged once more in the next frame.
 */
function giveRowsTheirRoom(browserWindow: Window): boolean {
  let hasChanged = false
  // Each row of links the page holds, of which a width may leave some static or undrawn
  for (const row of browserWindow.document.querySelectorAll<HTMLElement>(
    STUCK_ROWS,
  )) {
    const container = row.parentElement
    // A row that is its container's last part could only be given room inside itself, which would make it taller
    if (container === null || container.lastElementChild === row) {
      continue
    }
    const hasRoomChanged = writeRoom(
      container,
      roomOfRow(browserWindow, row, container),
    )
    hasChanged = hasChanged || hasRoomChanged
  }
  return hasChanged
}

/**
 * Cuts each box that sticks under the bar at the bar's foot while the end of its container pushes it up behind the bar,
 * line by line ({@link cutOf}), and draws it whole again once it stands under the bar. A box that is not drawn, or does
 * not stick, at the window's width is left uncut.
 *
 * {@link judgeStuckBoxes} calls it after it has given the rows their room.
 *
 * @param browserWindow - The window whose page holds the boxes.
 */
function cutStuckBoxes(browserWindow: Window): void {
  const page = browserWindow.document
  const barFoot = barFootOf(page)
  // Every box is read first and written after, so that no write makes the next read lay the page out again
  const cuts = [
    ...page.querySelectorAll<HTMLElement>(`${STUCK_COLUMNS}, ${STUCK_ROWS}`),
  ].map((box) => {
    const place = box.getBoundingClientRect()
    const isPushedUp =
      sticks(browserWindow, box) && place.top < barFoot - PLACE_TOLERANCE_PX
    // Only a box pushed up behind the bar has lines to read: a row held at the bar's foot never is, once it has its room
    return {
      box,
      cut: isPushedUp
        ? cutOf(
            place,
            [...box.querySelectorAll(BOX_LINES)]
              .map((line) => line.getBoundingClientRect())
              .filter((line) => line.height > 0),
            barFoot,
            focusedLineOf(browserWindow, box),
          )
        : 0,
    }
  })
  // Each box's cut, where it changed
  for (const { box, cut } of cuts) {
    const next = `${String(cut)}px`
    // Only a change is written, so that a frame that moves nothing draws nothing again
    if (cut === 0 && box.hasAttribute(CUT_MARK)) {
      box.removeAttribute(CUT_MARK)
      box.style.removeProperty('--stuck-cut')
    } else if (cut > 0 && box.style.getPropertyValue('--stuck-cut') !== next) {
      box.setAttribute(CUT_MARK, '')
      box.style.setProperty('--stuck-cut', next)
    }
  }
}

/**
 * Judges every box that sticks under the top bar once: gives the rows their room, then cuts what a container's end pushes
 * behind the bar.
 *
 * {@link installStuckContents} calls it once a frame while the page scrolls, when the window changes size, when the
 * focus moves and when the router brings a page.
 *
 * @param browserWindow - The window whose page holds the boxes.
 * @returns Whether a row's room changed, so that the boxes are to be judged once more in the next frame.
 */
function judgeStuckBoxes(browserWindow: Window): boolean {
  const hasRoomChanged = giveRowsTheirRoom(browserWindow)
  cutStuckBoxes(browserWindow)
  return hasRoomChanged
}

/**
 * Lists the tops of the lines of a stuck box that a focused line's ring reaches into from below: the line above it, where
 * the lines stand with no gap between them (Blume's column, 40px apart), and the ring reaches 4px out of its line. The
 * cut would draw such a line in part, whole lines being what it cuts, while it spares the ring.
 * {@link revealFocusedLine} reads them.
 *
 * @param box - The stuck box that holds the focus.
 * @param focused - The focused line.
 * @param ringTop - Where the focused line's ring begins, in px from the window's top.
 * @returns The top of each line the ring reaches into, none where a gap as deep as the ring stands above the line.
 */
function topsOfLinesInTheRing(
  box: Element,
  focused: Element,
  ringTop: number,
): number[] {
  const top = focused.getBoundingClientRect().top
  return [...box.querySelectorAll(BOX_LINES)]
    .filter((line) => !line.contains(focused) && !focused.contains(line))
    .map((line) => line.getBoundingClientRect())
    .filter(
      (place) =>
        place.height > 0 &&
        place.bottom > ringTop + PLACE_TOLERANCE_PX &&
        place.top < top - PLACE_TOLERANCE_PX,
    )
    .map((place) => place.top)
}

/**
 * Brings the focused line of a stuck box into view when it, its focus ring or a line its ring reaches into stands partly
 * behind the bar: Firefox leaves a link that lies inside the window where it is when the keyboard reaches it, and its
 * `scrollIntoView` moves no page for a line of a sticky box, so that a link at 45px under a bar of 0..64px was cut and
 * the focus on it unseen (About at 1280x900). Only a focus the keyboard gave (`:focus-visible`) is brought into view:
 * Chromium focuses a link at a press, and a page moved before the press ended would slide the link from under the
 * pointer, so that the click went to the line above (/gstack-ship's review; #989 met it on the section tracks). The
 * page is scrolled back until the highest of them stands at the bar's
 * foot, and the focused line at the page's scroll padding (the bar and 8px) at least: its ring whole, and the line above
 * it whole under the bar, never its foot alone, which the cut would leave drawn while it spares the ring. Only a box whose
 * top stands behind the bar comes down: a box at the bar's foot or below it shows whole, and one that sticks there does
 * not move with the page, so a scroll would only jump the words beside it (a press on the page tree's stuck name, a row
 * of its own list scrolled up under the name, scrolled the page 24px: /gstack-ship's review of #1065). A column that its
 * container's end pushes up comes down as far as that and no farther than its push, past which it stands in its place; a
 * box that scrolls with the page (a section track below 40rem) comes down with it as far as the line lacks.
 *
 * {@link installStuckContents} calls it in the frame after the focus moves.
 *
 * @param browserWindow - The window whose page holds the boxes.
 */
function revealFocusedLine(browserWindow: Window): void {
  const page = browserWindow.document
  const focused = page.activeElement
  const box = focused?.closest(`${STUCK_COLUMNS}, ${STUCK_ROWS}`) ?? null
  // Only a line of a stuck box that the keyboard reached is brought into view: any other focus is the browser's own to
  // place, and a press's focus (no `:focus-visible`) is the pointer's, since Chromium focuses a link at the press and a
  // page moved before the press ends slides the link from under the pointer, so the click goes to the line above (#989)
  if (focused === null || box === null || !focused.matches(':focus-visible')) {
    return
  }
  const barFoot = barFootOf(page)
  const boxTop = box.getBoundingClientRect().top
  // Only a box whose top stands behind the bar comes down when the page scrolls back: one at the bar's foot or below it
  // shows whole, and one that sticks there does not move with the page
  if (boxTop >= barFoot - PLACE_TOLERANCE_PX) {
    return
  }
  const top = focused.getBoundingClientRect().top
  const ringTop = top - ringOf(browserWindow, focused)
  const shownFrom = Math.min(
    ringTop,
    ...topsOfLinesInTheRing(box, focused, ringTop),
  )
  // A line whose ring, and each line its ring reaches into, stand at the bar's foot or below it is in view already
  if (shownFrom >= barFoot - PLACE_TOLERANCE_PX) {
    return
  }
  const scrollPadding =
    Number.parseFloat(
      browserWindow.getComputedStyle(page.documentElement).scrollPaddingTop,
    ) || barFoot
  const lack = Math.min(shownFrom - barFoot, top - scrollPadding)
  browserWindow.scrollBy({
    // A box that sticks comes down no farther than its push, past which it stands in its place and only the words beside
    // it would move; a box that scrolls with the page comes down with it as far as the line lacks
    top: sticks(browserWindow, box) ? Math.max(boxTop - barFoot, lack) : lack,
  })
}

/**
 * Keeps every box that sticks under the top bar from being drawn behind it (`DESIGN.md`, "The frame"): a row of links
 * holds whole at the bar's foot to the page's end, and a column is cut line by line at the bar's foot while the end of
 * its container pushes it up. Nothing is hidden, so every link keeps its place in the Tab order and the focus is never
 * lost. Each frame the page scrolls, each change of the window's size, each move of the focus and each page the router
 * brings in, the boxes are judged once ({@link judgeStuckBoxes}). No observer of the page's sizes runs: a decision page
 * holds the stage, whose frame Firefox lays out unstyled before each turn of one (`DESIGN.md`, "No observer of the
 * page's sizes runs while the stage's frame loads its specimen page").
 *
 * `SiteHeader.astro`'s script runs it once, on the first page: the listeners on the window and the document hear every
 * page the router brings in after it.
 *
 * @param browserWindow - The window whose pages hold the boxes.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installStuckContents(window)
 * ```
 */
export function installStuckContents(browserWindow: Window): () => void {
  const listeners = new AbortController()
  let isJudgeAsked = false
  const judgeInTheNextFrame = (): void => {
    // One judgment a frame, however many events the frame brings
    if (isJudgeAsked) {
      return
    }
    isJudgeAsked = true
    browserWindow.requestAnimationFrame(() => {
      isJudgeAsked = false
      // A row's new room moves it: its cut is judged again where it then stands
      if (judgeStuckBoxes(browserWindow)) {
        judgeInTheNextFrame()
      }
    })
  }
  // A change of size moves the boxes and draws or hides them
  browserWindow.addEventListener('resize', judgeInTheNextFrame, {
    passive: true,
    signal: listeners.signal,
  })
  // A scroll of the page moves the boxes, and a scroll inside one (the page tree's own list) moves its lines: a scroll of
  // a box reaches the window in no phase, so the document hears every scroll as it goes down to its box
  browserWindow.document.addEventListener('scroll', judgeInTheNextFrame, {
    capture: true,
    passive: true,
    signal: listeners.signal,
  })
  browserWindow.document.addEventListener(
    'focusin',
    () => {
      // The focused line keeps its ring, and comes into view in the frame after the browser has placed it
      judgeInTheNextFrame()
      browserWindow.requestAnimationFrame(() => {
        revealFocusedLine(browserWindow)
      })
    },
    { signal: listeners.signal },
  )
  browserWindow.document.addEventListener(
    PAGE_LOAD_EVENT,
    () => {
      // A page the router brings in is judged at once, and again where its rows' room has moved them
      if (judgeStuckBoxes(browserWindow)) {
        judgeInTheNextFrame()
      }
    },
    { signal: listeners.signal },
  )
  // The first page is judged at once, and again where its rows' room has moved them
  if (judgeStuckBoxes(browserWindow)) {
    judgeInTheNextFrame()
  }
  return (): void => {
    listeners.abort()
  }
}
