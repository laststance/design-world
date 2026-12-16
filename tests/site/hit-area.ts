import type { Locator } from '@playwright/test'

/**
 * The size, in CSS px, that a target needs each way on a touch screen: a finger's pad is about this wide, so a target
 * smaller than this either way is a press that misses.
 */
const MINIMUM_TARGET = 44

/**
 * What a finger can press: the links and controls of a page, the ARIA widgets that take a press, and the fields.
 * `a` counts only with an `href`, since a link without one is no link.
 */
const TARGET_SELECTOR = [
  'a[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="option"]',
  '[role="combobox"]',
].join(', ')

/** A rectangle in CSS px, from the top left of the screen's layout viewport. */
interface Rectangle {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** What the page measured of one target. */
interface HitArea {
  /** The target as a line to read: its tag, id, first classes and the words it carries. */
  readonly target: string
  /** The target's own box, as `getBoundingClientRect()` gives it: the number a test of the box alone would judge. */
  readonly box: Rectangle
  /**
   * The largest rectangle in which a press lands on the target or what is inside it (or on its label): a link's
   * stretched `::after` counts, and an element that covers the target takes its part away.
   */
  readonly hit: Rectangle
  /** Whether {@link HitArea.hit} is {@link MINIMUM_TARGET} px or more each way. */
  readonly isEnough: boolean
}

/** One rounded corner of a box: the ellipse its curve is part of, and which way the corner points from the box. */
interface Corner {
  readonly centreX: number
  readonly centreY: number
  readonly radiusX: number
  readonly radiusY: number
  readonly directionX: number
  readonly directionY: number
}

/** A box that a target is drawn in, with its rounded corners. */
interface Shape {
  readonly rect: DOMRect
  readonly corners: Corner[]
}

/** A block of cells of the lattice, by the first and last row and column in it. */
interface Block {
  readonly top: number
  readonly bottom: number
  readonly left: number
  readonly right: number
}

/** Whether a press at a whole pixel of the screen lands on the target. */
type IsOn = (x: number, y: number) => boolean

/**
 * Measures where a finger really lands for each target under a root, in the browser it runs in.
 *
 * It exists because a target's box is not the area that takes its press: a row's link may stretch a `::after` over the
 * whole row (the box says 20 px, the press has 70), and another element may lie over the box (a fixed bar, a pill) and
 * take the press away. A browser answers that for each point of the screen with `document.elementFromPoint`, so the
 * function asks it. For each target it scrolls the target to the middle of the screen, probes a lattice of points,
 * starting from the cells of the target's box and its labels' boxes and spreading through the cells that answer with
 * the target or something inside it (so a stretched `::after` is found wherever it reaches, with no reading of its
 * styles), picks the rectangle of those cells that comes nearest to the minimum each way, and moves each of its edges
 * to the pixel. The corners that a round border cuts from the target's own box count as its press: a round button is
 * pressed over its whole box.
 *
 * With `stopWhenEnough`, a target is first asked about one window of cells, as wide as the minimum each way, round the
 * middle of its box: when every cell of the window answers and the window's edges at the pixel are the minimum apart
 * each way, that is the hit area and the spreading is skipped. The verdict `isEnough` is the one the spreading gives,
 * and the work no longer grows with the area that a stretched `::after` covers. A target that the window does not show
 * to be enough is spread through whole, as without the option.
 *
 * A target that no finger can press is left out: a disabled or inert one, one the page does not draw, one that takes
 * no pointer event (unless it is a hidden or pointer-none input whose live `<label>` draws the choice and takes the
 * press, in which case each live label is measured in its place), one wholly off the screen (a skip link kept out of
 * it until it takes the focus), and one whose box is a pixel with no label.
 *
 * A target inside an area that scrolls on its own (a row of tabs) is measured as a finger finds it once the area has
 * stopped. Bringing the target to the middle moves such an area, and the browser sends the area's scroll event with the
 * next frame, while this function runs in one task: what the page marks from the scroll (a step over the end of a row,
 * which says more tabs lie beyond it) would still be the mark of the side that the area has just left, and would cover
 * the last tab. So the function sends the event itself, to each area that moved, and the page's listeners run now.
 *
 * Runs inside the page, so it takes no closure: Playwright sends its source. {@link measureHitAreas} calls it for a
 * page's targets and {@link hitAreaOf} for one element.
 *
 * @param root - The element whose targets are measured, or the one target when `selector` is `null`.
 * @param options - `selector`: which elements under (and including) `root` are targets, or `null` for `root` alone.
 * `minimum`: the size each way that makes a target enough. `stopWhenEnough`: whether to ask the window first, which
 * makes the `hit` of a target that it shows to be enough the window's edges and not the whole area the target covers.
 * `part`: which part of the targets to measure, its index from 1 of its count, the targets dealt out to the parts one
 * by one in document order; `null` for every target.
 * @returns One measurement for each target a finger can press, in document order.
 *
 * @example
 * ```ts
 * measureInPage(document.body, { selector: 'a[href]', minimum: 44, stopWhenEnough: false, part: null }) // => [{ target: 'a "Color"', box: {…}, hit: {…}, isEnough: false }]
 * ```
 */
function measureInPage(
  root: Element,
  {
    selector,
    minimum,
    stopWhenEnough,
    part,
  }: {
    selector: string | null
    minimum: number
    stopWhenEnough: boolean
    part: { index: number; count: number } | null
  },
): HitArea[] {
  /** The side of a cell of the lattice, in CSS px: even, so that a cell's centre is a whole pixel. */
  const CELL = 4
  const screenWidth = document.documentElement.clientWidth
  const screenHeight = innerHeight
  const columns = Math.ceil(screenWidth / CELL)
  const rows = Math.ceil(screenHeight / CELL)

  /** The whole pixel at the centre of a cell, kept on the screen. */
  const centreOf = (cell: number, screenSize: number): number =>
    Math.min(cell * CELL + CELL / 2, screenSize - 1)

  /** A rectangle rounded to a tenth of a pixel. */
  const rounded = (rect: Rectangle): Rectangle => ({
    x: Math.round(rect.x * 10) / 10,
    y: Math.round(rect.y * 10) / 10,
    width: Math.round(rect.width * 10) / 10,
    height: Math.round(rect.height * 10) / 10,
  })

  /** A target as a line to read: its tag, id, first classes and words. */
  const describe = (target: Element): string => {
    const words = (
      target.getAttribute('aria-label') ??
      target.textContent ??
      ''
    )
      .replaceAll(/\s+/gu, ' ')
      .trim()
      .slice(0, 40)
    const classes = [...target.classList]
      .slice(0, 3)
      .map((name) => `.${name}`)
      .join('')
    const id = target.id === '' ? '' : `#${target.id}`
    return `${target.localName}${id}${classes} "${words}"`
  }

  /** The rounded corners of an element's box (a radius of 0 is no corner), with radii scaled down as the browser does. */
  const cornersOf = (element: Element, rect: DOMRect): Corner[] => {
    const style = getComputedStyle(element)
    // A radius is one length for both axes, or two for an ellipse, each in px or in per cent of the side it runs along
    const radiusOf = (value: string): [number, number] => {
      const [across = '0', down = across] = value.split(' ')
      const lengthOf = (word: string, side: number): number =>
        word.endsWith('%') ? (parseFloat(word) / 100) * side : parseFloat(word)
      return [lengthOf(across, rect.width), lengthOf(down, rect.height)]
    }
    const topLeft = radiusOf(style.borderTopLeftRadius)
    const topRight = radiusOf(style.borderTopRightRadius)
    const bottomRight = radiusOf(style.borderBottomRightRadius)
    const bottomLeft = radiusOf(style.borderBottomLeftRadius)
    // Radii that would overlap along a side are all scaled down together, until they just fit
    const scale = Math.min(
      1,
      rect.width / (topLeft[0] + topRight[0]),
      rect.width / (bottomLeft[0] + bottomRight[0]),
      rect.height / (topLeft[1] + bottomLeft[1]),
      rect.height / (topRight[1] + bottomRight[1]),
    )
    // Each corner: its radii, the point of the box it rounds, and the way it points from the box
    const placed: [[number, number], number, number, number, number][] = [
      [topLeft, rect.left, rect.top, -1, -1],
      [topRight, rect.right, rect.top, 1, -1],
      [bottomRight, rect.right, rect.bottom, 1, 1],
      [bottomLeft, rect.left, rect.bottom, -1, 1],
    ]
    return placed
      .map(([radii, x, y, directionX, directionY]) => ({
        centreX: x - directionX * radii[0] * scale,
        centreY: y - directionY * radii[1] * scale,
        radiusX: radii[0] * scale,
        radiusY: radii[1] * scale,
        directionX,
        directionY,
      }))
      .filter((corner) => corner.radiusX > 0 && corner.radiusY > 0)
  }

  /**
   * How far inside a corner's curve a point still counts as cut away, in CSS px. Gecko hit-tests a round border with a
   * coarser curve than the one it draws, and a box laid out between whole pixels (at 416.4) shifts that curve by up to a
   * pixel: the last rows of a 44 px button with a 12 px radius answered with the element behind it at their corners,
   * inside the drawn shape (it measured 42.6 px high in Firefox; Chromium and WebKit hit the whole shape). The band is the
   * corner's, whose press the rule gives to the target anyway, so that what an engine rounds off a pixel or two inside the
   * curve is not held against the target.
   */
  const CURVE_SLACK = 2

  /** Whether a point lies in the part of a corner's square that its curve cuts away: inside the box, outside its shape. */
  const isCutAway = (corner: Corner, x: number, y: number): boolean =>
    (x - corner.centreX) * corner.directionX > 0 &&
    (y - corner.centreY) * corner.directionY > 0 &&
    ((x - corner.centreX) / Math.max(corner.radiusX - CURVE_SLACK, 1)) ** 2 +
      ((y - corner.centreY) / Math.max(corner.radiusY - CURVE_SLACK, 1)) ** 2 >
      1

  /** The labels of a field, which take its press: a press on one acts on the field. */
  const labelsOf = (target: Element): HTMLElement[] =>
    'labels' in target && target.labels instanceof NodeList
      ? [...target.labels].filter((label) => label instanceof HTMLElement)
      : []

  /** Whether an element itself is drawn, not inert and takes pointer events. */
  const takesPress = (element: Element): boolean =>
    element.closest('[inert]') === null &&
    element.checkVisibility({ visibilityProperty: true }) &&
    getComputedStyle(element).pointerEvents !== 'none'

  /**
   * Lists the elements that take a press for one target: the target itself when it takes a press, or each live label
   * that draws it when the target is a hidden or pointer-none input (such as `.sp input.vh`).
   */
  const pressTargetsOf = (target: Element): Element[] => {
    // A disabled or inert control cannot be pressed, even through a label
    if (target.matches(':disabled') || target.closest('[inert]') !== null) {
      return []
    }
    // A target that takes pointer events itself is measured as one control, with its live labels
    if (takesPress(target)) {
      return [target]
    }
    // A hidden or pointer-none input is pressed through each live label that draws its choice
    return labelsOf(target).filter(takesPress)
  }

  /**
   * Whether no finger can press the target at all: it is disabled, inert, not drawn (`display` or `visibility`: a control
   * that fades out stays in the page, hidden, until it is wanted again), or takes no pointer event.
   */
  const isDead = (target: Element): boolean =>
    target.matches(':disabled') || !takesPress(target)

  /** Whether a box lies, wholly or in part, on the screen. */
  const isOnScreen = (rect: DOMRect): boolean =>
    rect.right > 0 &&
    rect.bottom > 0 &&
    rect.left < screenWidth &&
    rect.top < screenHeight

  /**
   * Builds the question "does a press here land on the target?". It lands on the target, on what is inside it, or on
   * its label. The part of the target's own box that a round border cuts away is the target's press too: a round
   * button is pressed over its whole 44 by 44 px box, whatever its surface shows in the corners.
   */
  const pressOn =
    (target: Element, labels: Element[], shapes: Shape[]): IsOn =>
    (x, y) => {
      const top = document.elementFromPoint(x, y)
      // Nothing is there: the point is off the screen
      if (top === null) {
        return false
      }
      // The press lands on the target or its label
      if (target.contains(top) || labels.some((label) => label.contains(top))) {
        return true
      }
      // A finger's press covers the whole pixel, not its corner alone: Gecko hit-tests a box that lies between whole
      // pixels (a pill at 406.5) a pixel or two short of its edge, and answers at the corner of a pixel there where it
      // answers with the target at the pixel's centre. The pixel counts if the centre lands too.
      const middle = document.elementFromPoint(x + 0.5, y + 0.5)
      // The centre of the pixel lands on the target or its label
      if (
        middle !== null &&
        (target.contains(middle) ||
          labels.some((label) => label.contains(middle)))
      ) {
        return true
      }
      // The centre of the pixel is the point that a corner's curve is judged at
      return shapes.some(
        ({ rect, corners }) =>
          x + 0.5 >= rect.left &&
          x + 0.5 < rect.right &&
          y + 0.5 >= rect.top &&
          y + 0.5 < rect.bottom &&
          corners.some((corner) => isCutAway(corner, x + 0.5, y + 0.5)),
      )
    }

  /** The cells of a box and one cell beyond it, so that a box thinner than a cell still has a cell to start from. */
  const cellsAround = (rect: DOMRect): [number, number][] => {
    const cells: [number, number][] = []
    // Each row of cells the box reaches, and in it each column
    for (
      let row = Math.floor(rect.top / CELL) - 1;
      row <= Math.ceil(rect.bottom / CELL);
      row += 1
    ) {
      // Each cell of the row
      for (
        let column = Math.floor(rect.left / CELL) - 1;
        column <= Math.ceil(rect.right / CELL);
        column += 1
      ) {
        cells.push([column, row])
      }
    }
    return cells
  }

  /**
   * Asks about the one window of cells that a target of the minimum size has: as many cells each way as the minimum
   * needs (their centres lie 40 px apart for 44 px, and the edges at the pixel make the rest), round the middle of
   * one of the target's boxes and kept on the screen. It is the cheap way to tell a target that is enough: a stretched
   * `::after` over a whole row would otherwise be asked about cell by cell. The window's cells are the spreading's own,
   * asked at the same centres, so a press that goes elsewhere at one of them (a thin element over the middle of a
   * button) sends the target to the spreading, which gives it the verdict it gives without the window.
   *
   * @returns The window when every cell of it answers, or `null` when a cell goes elsewhere (the target may still be
   * enough, which only the spreading can tell).
   */
  const middleWindowOf = (isOn: IsOn, ownRects: DOMRect[]): Block | null => {
    const side = Math.ceil(minimum / CELL)
    const keepOn = (cell: number, cells: number): number =>
      Math.max(0, Math.min(cell, cells - side))
    // Each box of the target that is on the screen
    for (const rect of ownRects.filter(isOnScreen)) {
      const left = keepOn(
        Math.floor((rect.left + rect.width / 2) / CELL) - Math.floor(side / 2),
        columns,
      )
      const top = keepOn(
        Math.floor((rect.top + rect.height / 2) / CELL) - Math.floor(side / 2),
        rows,
      )
      let isWhole = true
      // Each cell of the window: the first that goes elsewhere ends the asking
      for (let row = top; isWhole && row < top + side; row += 1) {
        // Each cell of the row
        for (let column = left; column < left + side; column += 1) {
          // A cell where the press goes elsewhere
          if (
            !isOn(centreOf(column, screenWidth), centreOf(row, screenHeight))
          ) {
            isWhole = false
            break
          }
        }
      }
      // Every cell of the window answered
      if (isWhole) {
        return { top, bottom: top + side - 1, left, right: left + side - 1 }
      }
    }
    return null
  }

  /**
   * Asks the lattice where a press lands on the target: first the cells of the starting boxes, then, one after the
   * other, the neighbours of each cell that answered. A cell is a number, `row * columns + column`.
   *
   * @returns The state of each cell (0 not asked, 1 a press there goes elsewhere, 2 it lands on the target), and the
   * cells that answered, in the order they were found.
   */
  const spreadFrom = (
    isOn: IsOn,
    starts: DOMRect[],
  ): { cells: Uint8Array; found: number[] } => {
    const cells = new Uint8Array(columns * rows)
    const found: number[] = []
    // A cell is asked once, at its centre, and queued for its neighbours when it answers
    const ask = (column: number, row: number): void => {
      // A cell off the screen, or one asked already, is not asked
      if (
        column < 0 ||
        row < 0 ||
        column >= columns ||
        row >= rows ||
        cells[row * columns + column] !== 0
      ) {
        return
      }
      const isHit = isOn(
        centreOf(column, screenWidth),
        centreOf(row, screenHeight),
      )
      cells[row * columns + column] = isHit ? 2 : 1
      // A cell that answers is read later, for its own neighbours
      if (isHit) {
        found.push(row * columns + column)
      }
    }
    // Each starting box
    for (const start of starts) {
      // Each of its cells
      for (const [column, row] of cellsAround(start)) {
        ask(column, row)
      }
    }
    // The list grows as it is read, so the loop ends when no cell has a neighbour left to ask
    for (let read = 0; read < found.length; read += 1) {
      const index = found[read] ?? 0
      const column = index % columns
      const row = Math.floor(index / columns)
      ask(column + 1, row)
      ask(column - 1, row)
      ask(column, row + 1)
      ask(column, row - 1)
    }
    return { cells, found }
  }

  /** The block of cells that the cells found span. */
  const blockSpannedBy = (found: number[]): Block => {
    let block = { top: rows, bottom: 0, left: columns, right: 0 }
    // Each cell widens the block to reach it
    for (const index of found) {
      const row = Math.floor(index / columns)
      const column = index % columns
      block = {
        top: Math.min(block.top, row),
        bottom: Math.max(block.bottom, row),
        left: Math.min(block.left, column),
        right: Math.max(block.right, column),
      }
    }
    return block
  }

  /** The longest run of columns inside a block that answer in every row so far (marked 1), as its first column and length. */
  const longestRun = (
    answers: Uint8Array,
    block: Block,
  ): { start: number; length: number } => {
    let longest = { start: block.left, length: 0 }
    let start = -1
    // One column past the block's last closes a run that reaches it
    for (let column = block.left; column <= block.right + 1; column += 1) {
      const isAnswer = column <= block.right && answers[column] === 1
      // A run starts at the first answering column and ends at the first one that does not
      if (isAnswer && start === -1) {
        start = column
      } else if (!isAnswer && start !== -1) {
        longest =
          column - start > longest.length
            ? { start, length: column - start }
            : longest
        start = -1
      }
    }
    return longest
  }

  /** Keeps in `answers` only the columns of the block whose cell in the row answers too. */
  const narrowTo = (
    answers: Uint8Array,
    cells: Uint8Array,
    row: number,
    block: Block,
  ): void => {
    // Each column of the block
    for (let column = block.left; column <= block.right; column += 1) {
      // A column whose cell in this row goes elsewhere leaves the band
      if (cells[row * columns + column] !== 2) {
        answers[column] = 0
      }
    }
  }

  /** How near a rectangle is to the minimum each way (its area with each side cut at the minimum), then its area. */
  const scoreOf = (width: number, height: number): [number, number] => [
    Math.min(width, minimum) * Math.min(height, minimum),
    width * height,
  ]

  /**
   * Picks the rectangle of answering cells nearest the minimum each way: the one with the best score, and of those the
   * larger. A band of rows keeps the columns that answer in every row.
   */
  const bestRectangleOf = (cells: Uint8Array, found: number[]): Block => {
    const spanned = blockSpannedBy(found)
    let best = { score: [-1, -1], block: spanned }
    // Each band of rows, from its top row
    for (let top = spanned.top; top <= spanned.bottom; top += 1) {
      const answers = new Uint8Array(columns).fill(1)
      // Each band that starts at the top row, one row taller each time
      for (let bottom = top; bottom <= spanned.bottom; bottom += 1) {
        narrowTo(answers, cells, bottom, spanned)
        const run = longestRun(answers, spanned)
        const score = scoreOf(run.length * CELL, (bottom - top + 1) * CELL)
        // A band replaces the best when it scores more, or scores the same on a larger area
        if (
          score[0] > (best.score[0] ?? -1) ||
          (score[0] === best.score[0] && score[1] > (best.score[1] ?? -1))
        ) {
          best = {
            score,
            block: {
              top,
              bottom,
              left: run.start,
              right: run.start + run.length - 1,
            },
          }
        }
      }
    }
    return best.block
  }

  /**
   * Moves each edge of a block of cells to the pixel. The browser answers a press by whole pixels, so an edge is the
   * first (or last) pixel whose whole side lands on the target, and it lies between the centre pixel of the cell
   * outside (which did not answer) and that of the first cell inside (which did). The browser's pixels can stand a
   * pixel off a box laid out between two (a box from 399.9 to 443.9 is pressed from 400 to 443), so an edge within a
   * pixel of one of the target's own is that edge.
   *
   * @returns The left, right, top and bottom edges, in CSS px.
   */
  const edgesOf = (
    block: Block,
    isOn: IsOn,
    ownRects: DOMRect[],
  ): { left: number; right: number; top: number; bottom: number } => {
    // Whether the whole side of the block, at a pixel across it, lands on the target
    const isSideOn = (isVertical: boolean, pixel: number): boolean => {
      const from = isVertical ? block.top : block.left
      const to = isVertical ? block.bottom : block.right
      // Each cell along the side
      for (let cell = from; cell <= to; cell += 1) {
        const along = centreOf(cell, isVertical ? screenHeight : screenWidth)
        // One point of the side goes elsewhere
        if (!(isVertical ? isOn(pixel, along) : isOn(along, pixel))) {
          return false
        }
      }
      return true
    }
    /** One edge of the block: the probes run from the far end in, and the first side that lands is the edge. */
    const edge = (
      isVertical: boolean,
      isFirst: boolean,
      cell: number,
    ): number => {
      const border = (isFirst ? cell : cell + 1) * CELL
      const limit = isVertical ? screenWidth : screenHeight
      // Each pixel between the two centres
      for (let step = 0; step < CELL; step += 1) {
        const pixel = isFirst
          ? border - CELL / 2 + 1 + step
          : border + CELL / 2 - 1 - step
        // The first pixel is where the target starts, the last one is where it ends
        if (pixel >= 0 && pixel < limit && isSideOn(isVertical, pixel)) {
          return isFirst ? pixel : pixel + 1
        }
      }
      return border
    }
    const nearOwn = (found: number, own: number[]): number =>
      own.find((edgeOfOwn) => Math.abs(edgeOfOwn - found) <= 1) ?? found
    return {
      left: nearOwn(
        edge(true, true, block.left),
        ownRects.map((rect) => rect.left),
      ),
      right: nearOwn(
        edge(true, false, block.right),
        ownRects.map((rect) => rect.right),
      ),
      top: nearOwn(
        edge(false, true, block.top),
        ownRects.map((rect) => rect.top),
      ),
      bottom: nearOwn(
        edge(false, false, block.bottom),
        ownRects.map((rect) => rect.bottom),
      ),
    }
  }

  /**
   * The areas round a target that scroll on their own, with the place each is scrolled to: every ancestor below the page
   * that has more inside than it shows. The page itself is left out: every target moves it, and no mark of the page
   * follows it.
   */
  const scrollAreasAround = (
    target: Element,
  ): { area: Element; left: number; top: number }[] => {
    const areas: { area: Element; left: number; top: number }[] = []
    // Each ancestor, up to the body
    for (
      let area = target.parentElement;
      area !== null &&
      area !== document.body &&
      area !== document.documentElement;
      area = area.parentElement
    ) {
      // Only an area with more inside than it shows can be scrolled
      if (
        area.scrollWidth > area.clientWidth ||
        area.scrollHeight > area.clientHeight
      ) {
        areas.push({ area, left: area.scrollLeft, top: area.scrollTop })
      }
    }
    return areas
  }

  /** Margin from the top and bottom edges of the screen that keeps a target clear of fixed bars without scrolling. */
  const CLEAR_BAND = 96

  /** Whether a box already lies wholly inside the clear band of the screen without needing a scroll. */
  const isInClearBand = (rect: DOMRect): boolean =>
    rect.width > 1 &&
    rect.height > 1 &&
    rect.top >= CLEAR_BAND &&
    rect.bottom <= screenHeight - CLEAR_BAND &&
    rect.left >= 0 &&
    rect.right <= screenWidth

  /**
   * Whether an element makes the box that a fixed descendant is placed in, so that such a descendant scrolls with the
   * page: a transform, a 3D context, a perspective, a filter, layout or paint containment (a container query's and
   * `content-visibility`'s too), or a promise of one of them in `will-change`.
   */
  const holdsFixedBoxes = (element: Element): boolean => {
    const style = getComputedStyle(element)
    const isSet = (property: string): boolean =>
      !['', 'none', 'normal', 'auto', 'flat'].includes(
        style.getPropertyValue(property),
      )
    return (
      [
        'transform',
        'translate',
        'rotate',
        'scale',
        'transform-style',
        'perspective',
        'filter',
        'backdrop-filter',
        'container-type',
      ].some(isSet) ||
      /layout|paint|strict|content/u.test(style.contain) ||
      /auto|hidden/u.test(style.getPropertyValue('content-visibility')) ||
      /transform|translate|rotate|scale|perspective|filter/u.test(
        style.willChange,
      )
    )
  }

  /**
   * Whether a target stands in a box fixed to the window, which the page's scroll does not move: a `position: fixed`
   * box in the top layer (an open popover, a modal dialog), whatever its ancestors, or one with no ancestor that holds
   * it. A box of the top layer placed `absolute` stands on the page and scrolls with it.
   */
  const isInFixedBox = (target: Element): boolean => {
    // Each ancestor, up to the root
    for (
      let ancestor = target.parentElement;
      ancestor !== null;
      ancestor = ancestor.parentElement
    ) {
      const isFixed = getComputedStyle(ancestor).position === 'fixed'
      // The top layer is placed by the window whatever lies round it, when it is fixed
      if (ancestor.matches(':popover-open, :modal')) {
        return isFixed
      }
      // A fixed box is fixed to the window when none of its own ancestors holds it
      if (isFixed) {
        // Each ancestor of the fixed box
        for (
          let outer = ancestor.parentElement;
          outer !== null;
          outer = outer.parentElement
        ) {
          // An ancestor that holds the box takes it along with the page's scroll
          if (holdsFixedBoxes(outer)) {
            return false
          }
        }
        return true
      }
    }
    return false
  }

  /**
   * Brings a target to the middle of each area round it that scrolls, the innermost first, and leaves the page where it
   * is, as a finger does in a surface fixed to the window: it scrolls the surface, not the page under it. Each scroll is
   * instant whatever the area's `scroll-behavior`: a smooth one would still carry the target while it is measured.
   */
  const centreInAreas = (
    target: Element,
    areas: readonly { area: Element }[],
  ): void => {
    // Each area, from the innermost out, moves the target to its own middle
    for (const { area } of areas) {
      const areaBox = area.getBoundingClientRect()
      const box = target.getBoundingClientRect()
      area.scrollTo({
        top:
          area.scrollTop +
          box.top +
          box.height / 2 -
          (areaBox.top + area.clientTop + area.clientHeight / 2),
        left:
          area.scrollLeft +
          box.left +
          box.width / 2 -
          (areaBox.left + area.clientLeft + area.clientWidth / 2),
        behavior: 'instant',
      })
    }
  }

  /** Puts each area round a target back where it stood before the target was centred in it. */
  const putAreasBack = (
    areas: readonly { area: Element; left: number; top: number }[],
  ): void => {
    // Each area goes back to the place it was scrolled to
    for (const { area, left, top } of areas) {
      area.scrollTo({ left, top, behavior: 'instant' })
    }
  }

  /**
   * Sends the `scroll` event of each area round a target that moved: the browser would send it with the next frame,
   * and the measure runs in one task, so what the page marks from the scroll (a step over the end of a row) is marked
   * before the target is measured.
   */
  const sendScrollOfMovedAreas = (
    areas: readonly { area: Element; left: number; top: number }[],
  ): void => {
    // Each area that moved sends the scroll event that the browser would send with the next frame
    for (const { area, left, top } of areas) {
      // An area that stayed where it was sends nothing
      if (area.scrollLeft !== left || area.scrollTop !== top) {
        area.dispatchEvent(new Event('scroll'))
      }
    }
  }

  /**
   * Centres a target in the areas round it ({@link centreInAreas}) and says whether that placed it where a finger can be
   * measured with the page left where it is: a target in a box fixed to the window once it is on the screen, any other
   * once it lies wholly in the clear band.
   */
  const isPlacedByAreas = (
    target: Element,
    areas: readonly { area: Element }[],
    isFixed: boolean,
  ): boolean => {
    centreInAreas(target, areas)
    const box = target.getBoundingClientRect()
    return isFixed ? isOnScreen(box) : isInClearBand(box)
  }

  /**
   * Brings a target to the middle of the screen, as the finger's scan does, and sends the `scroll` event of each area
   * round it that moved ({@link sendScrollOfMovedAreas}). A target with no scrollable ancestor that already lies wholly
   * inside the clear band stays where it is, avoiding redundant scrolls on long lists such as `/atlas/a-z` (#77).
   *
   * A target inside areas that scroll is first brought to the middle of those areas alone, and the page stays where it
   * is when that places it ({@link isPlacedByAreas}). `scrollIntoView` scrolls the page too, which costs WebKit a style
   * and layout pass of the whole page for each target (the rows of the page tree, a panel of its own: the Components
   * index took 13.3 s with it and 11.0 s without, #644), and moves what a fixed box is placed by, so that the HUD
   * settings card, which hangs from its bar, shrank under the row the scan aimed at (#725).
   *
   * A target its areas do not place is brought to the middle of the screen as before, so that no target is lost to the
   * scan: one outside a fixed box from where its areas stood ({@link putAreasBack}), since centring moved them for
   * nothing (a hidden input that is fixed to the window's corner, and pressed through its label, does not move with
   * them, and its label would be carried to the screen's edge).
   */
  const bringToMiddle = (target: Element): void => {
    const areasBefore = scrollAreasAround(target)
    // Skip scrolling when the target is already in the clear band with no scrollable ancestor
    if (
      areasBefore.length === 0 &&
      isInClearBand(target.getBoundingClientRect())
    ) {
      return
    }
    const isFixed = isInFixedBox(target)
    // The areas round the target place it, or the page scrolls too
    if (!isPlacedByAreas(target, areasBefore, isFixed)) {
      // A target outside a fixed box goes to the middle from where its areas stood
      if (!isFixed) {
        putAreasBack(areasBefore)
      }
      target.scrollIntoView({
        block: 'center',
        inline: 'center',
        behavior: 'instant',
      })
    }
    sendScrollOfMovedAreas(areasBefore)
  }

  /** Measures a cell block at pixel precision. */
  const hitOfBlock = (
    block: Block,
    isOn: IsOn,
    ownRects: DOMRect[],
  ): Rectangle => {
    const edges = edgesOf(block, isOn, ownRects)
    return rounded({
      x: edges.left,
      y: edges.top,
      width: edges.right - edges.left,
      height: edges.bottom - edges.top,
    })
  }

  /** Lists candidate sub-blocks trimming outer columns or rows from the axis that already meets the minimum. */
  const trimmedBlocksOf = (block: Block, initial: Rectangle): Block[] => {
    const minCells = Math.ceil(minimum / CELL)
    const widthCells = block.right - block.left + 1
    const heightCells = block.bottom - block.top + 1
    const candidates: Block[] = []
    // Drop outer columns when a wide block lost height at a curved left/right end
    if (initial.height < minimum && initial.width >= minimum) {
      // Try trimming 1..excess columns from either end
      for (let drop = 1; drop <= widthCells - minCells; drop += 1) {
        candidates.push(
          { ...block, right: block.right - drop },
          { ...block, left: block.left + drop },
        )
      }
    }
    // Drop outer rows when a tall block lost width at a curved top/bottom end
    if (initial.width < minimum && initial.height >= minimum) {
      // Try trimming 1..excess rows from either end
      for (let drop = 1; drop <= heightCells - minCells; drop += 1) {
        candidates.push(
          { ...block, bottom: block.bottom - drop },
          { ...block, top: block.top + drop },
        )
      }
    }
    return candidates
  }

  /**
   * Trims outer cells from the wide axis of a coarse block when one corner cell clipped by a rounded ancestor
   * (such as a capsule track) pulled the other axis under the minimum, keeping only a pixel-verified rectangle.
   */
  const fitCornerTrimmed = (
    block: Block,
    initial: Rectangle,
    isOn: IsOn,
    ownRects: DOMRect[],
  ): Rectangle => {
    // Only retry when the block failed pixel precision on one axis
    if (initial.width >= minimum && initial.height >= minimum) {
      return initial
    }
    // Accept the first trimmed sub-block whose exact pixel edges reach the minimum on both axes
    for (const candidate of trimmedBlocksOf(block, initial)) {
      const trimmed = hitOfBlock(candidate, isOn, ownRects)
      // Return as soon as a solid pixel-verified rectangle reaches the minimum each way
      if (trimmed.width >= minimum && trimmed.height >= minimum) {
        return trimmed
      }
    }
    return initial
  }

  /** Measures one target, or answers `null` when no finger can press it. */
  const measure = (target: Element): HitArea | null => {
    // A target that no finger can press is no target
    if (isDead(target)) {
      return null
    }
    bringToMiddle(target)
    const labels = labelsOf(target).filter(takesPress)
    // The places the target is drawn in: one for a box, one for each line of a link that breaks, and its labels'
    const shapes = [target, ...labels].flatMap((element) =>
      [...element.getClientRects()]
        .filter((rect) => rect.width > 1 && rect.height > 1)
        .map((rect) => ({ rect, corners: cornersOf(element, rect) })),
    )
    const ownRects = shapes.map(({ rect }) => rect)
    // A target with no box of more than a pixel, or none on the screen, is pressed by no finger
    if (!ownRects.some(isOnScreen)) {
      return null
    }
    const isOn = pressOn(target, labels, shapes)
    const box = rounded(target.getBoundingClientRect())
    const middleWindow = stopWhenEnough ? middleWindowOf(isOn, ownRects) : null
    // The window shows the target to be enough: its edges at the pixel are the hit area, and the spreading is skipped
    if (middleWindow !== null) {
      const hit = hitOfBlock(middleWindow, isOn, ownRects)
      // The edges at the pixel are the minimum apart each way: the target is enough, and nothing more is asked
      if (hit.width >= minimum && hit.height >= minimum) {
        return { target: describe(target), box, hit, isEnough: true }
      }
    }
    const { cells, found } = spreadFrom(isOn, ownRects)
    // No press lands on the target: all of it is covered
    if (found.length === 0) {
      return {
        target: describe(target),
        box,
        hit: { x: box.x, y: box.y, width: 0, height: 0 },
        isEnough: false,
      }
    }
    const bestBlock = bestRectangleOf(cells, found)
    const hit = fitCornerTrimmed(
      bestBlock,
      hitOfBlock(bestBlock, isOn, ownRects),
      isOn,
      ownRects,
    )
    return {
      target: describe(target),
      box,
      hit,
      isEnough: hit.width >= minimum && hit.height >= minimum,
    }
  }

  const rawTargets =
    selector === null
      ? [root]
      : [
          ...(root.matches(selector) ? [root] : []),
          ...root.querySelectorAll(selector),
        ]
  const targets = [...new Set(rawTargets.flatMap(pressTargetsOf))]
  // A part takes the targets whose place in the page's order is dealt to it, one by one, so that each target stands in
  // exactly one part; with no part every target is measured
  const measured =
    part === null
      ? targets
      : targets.filter(
          (_target, place) => place % part.count === part.index - 1,
        )
  // Each target is measured alone, scrolled to the middle of the screen
  return measured
    .map((target) => measure(target))
    .filter((area) => area !== null)
}

/**
 * Measures the true hit area of every target of a page, so that a test judges the area a finger presses and not the
 * box of the element.
 *
 * Called by the spec of the touch targets (`touch.spec.ts`) for each page and width it walks.
 *
 * @param root - A locator for the element whose targets are measured: the page's `html` or one panel.
 * @param options - `stopWhenEnough`: ask each target about one window round the middle of its box first, so that the
 * work does not grow with the area a stretched link covers. The verdict `isEnough` is the same; the `hit` of a target
 * that the window shows to be enough is the window's edges and not the whole area. The sweep of every page asks for
 * it; a test of exact `hit` numbers does not. `minimum`: the size each way that makes a target enough, 44 px for a
 * finger unless the caller asks for the 40 px that a mouse's pointer needs (`pointer-targets.spec.ts`). `part`: which
 * part of the targets to measure, its index from 1 of its count, the targets dealt out to the parts one by one in
 * document order, so that a page whose targets cost more than a test's time is measured in parts that hold every
 * target once: the one way both sweeps cut a page (the A to Z index's 1,725 targets took 17 s at 768 px on the iPhone,
 * #1061; the Components index's 418 took 17 to 35 s with a mouse in WebKit on a runner, #928); every target without it.
 * @returns One measurement for each target a finger can press, in document order.
 *
 * @example
 * ```ts
 * const areas = await measureHitAreas(page.locator('html'))
 * expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
 * await measureHitAreas(page.locator('html'), { part: { index: 2, count: 6 } }) // the 2nd, 8th, 14th … target
 * ```
 */
export async function measureHitAreas(
  root: Locator,
  {
    stopWhenEnough = false,
    minimum = MINIMUM_TARGET,
    part = null,
  }: {
    stopWhenEnough?: boolean
    minimum?: number
    part?: { index: number; count: number } | null
  } = {},
): Promise<HitArea[]> {
  return root.evaluate(measureInPage, {
    selector: TARGET_SELECTOR,
    minimum,
    stopWhenEnough,
    part,
  })
}

/**
 * Measures the true hit area of one element, so that a test of a named control reads where a finger lands on it.
 *
 * @param target - A locator for the element, whatever its role.
 * @returns The measurement, or `null` when no finger can press the element (it is not drawn, it is disabled).
 *
 * @example
 * ```ts
 * const area = await hitAreaOf(page.getByRole('button', { name: 'Menu' }))
 * expect(area?.isEnough).toBe(true)
 * ```
 */
export async function hitAreaOf(target: Locator): Promise<HitArea | null> {
  const [area = null] = await target.evaluate(measureInPage, {
    selector: null,
    minimum: MINIMUM_TARGET,
    stopWhenEnough: false,
    part: null,
  })
  return area
}
