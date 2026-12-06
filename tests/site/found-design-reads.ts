/**
 * What the specimens of the found designs of #229 draw, read inside the page.
 *
 * Every function here runs in the browser (`page.evaluate(readX)`), so each uses nothing outside itself.
 */

/** What {@link readBentoGrid} found of the grid of tiles. */
export interface BentoGridReport {
  /** The grid's number of columns. */
  readonly columns: number
  /** The gap between rows and the gap between columns: one value for every tile. */
  readonly rowGap: number
  readonly columnGap: number
  /** Each tile's box, in the order of the markup. */
  readonly widths: number[]
  readonly heights: number[]
  readonly tops: number[]
  readonly lefts: number[]
  readonly rights: number[]
  /** How many tiles are wider or taller than one and a half of the narrowest or shortest: tiles that span more than one cell. */
  readonly spanning: number
  /** The sum of each tile's box with the gap after it, and the grid's own box with its trailing gap: equal when no cell is empty. */
  readonly coveredArea: number
  readonly gridArea: number
  /** The window's width. */
  readonly windowWidth: number
}

/**
 * Reads the grid of tiles of the bento grid specimen: its columns, its gaps, the box of each tile, and how much of its
 * area the tiles cover.
 *
 * The specimens' review spec calls it with `page.evaluate`.
 *
 * @returns What the grid's tiles measure.
 * @throws When the page has no grid of tiles.
 *
 * @example
 * ```ts
 * const grid = await page.evaluate(readBentoGrid)
 * ```
 */
export function readBentoGrid(): BentoGridReport {
  const list = document.querySelector('.bt-grid')
  // A page without the grid has nothing to measure
  if (list === null) {
    throw new Error('The page has no grid of tiles.')
  }
  const style = getComputedStyle(list)
  const gap = parseFloat(style.rowGap)
  const box = list.getBoundingClientRect()
  const boxes = Array.from(list.children, (tile) =>
    tile.getBoundingClientRect(),
  )
  const narrowest = Math.min(...boxes.map((tile) => tile.width))
  const shortest = Math.min(...boxes.map((tile) => tile.height))
  return {
    columns: style.gridTemplateColumns.split(' ').length,
    rowGap: gap,
    columnGap: parseFloat(style.columnGap),
    widths: boxes.map((tile) => Math.round(tile.width)),
    heights: boxes.map((tile) => Math.round(tile.height)),
    tops: boxes.map((tile) => Math.round(tile.top)),
    lefts: boxes.map((tile) => Math.round(tile.left)),
    rights: boxes.map((tile) => tile.right),
    spanning: boxes.filter(
      (tile) => tile.width > narrowest * 1.5 || tile.height > shortest * 1.5,
    ).length,
    coveredArea: boxes.reduce(
      (sum, tile) => sum + (tile.width + gap) * (tile.height + gap),
      0,
    ),
    gridArea: (box.width + gap) * (box.height + gap),
    windowWidth: window.innerWidth,
  }
}

/**
 * Reads where the pictures of the bento tiles are cut: a line of code or of a log whose last character lies on or past
 * the edge of its panel, and a row of text that the foot of its picture crosses, which would show the top of its letters
 * and lose the rest.
 *
 * The specimens' review spec calls it with `page.evaluate`.
 *
 * @returns One line for each cut; none when every line fits and every foot falls between two rows.
 *
 * @example
 * ```ts
 * const cuts = await page.evaluate(readPictureCuts)
 * ```
 */
export function readPictureCuts(): string[] {
  const pastTheEdge = Array.from(document.querySelectorAll('.bt-ln')).flatMap(
    (line) => {
      const panel = line.closest('.bt-side, .bt-mini')
      const range = document.createRange()
      range.selectNodeContents(line)
      const overshoot =
        panel === null
          ? -1
          : range.getBoundingClientRect().right -
            panel.getBoundingClientRect().right
      return overshoot > -0.5
        ? [
            `${line.textContent.trim()}: ${overshoot.toFixed(1)}px past the edge`,
          ]
        : []
    },
  )
  const crossedByTheFoot = Array.from(
    document.querySelectorAll(
      '.bt-mini .bt-ln, .bt-mini .bt-row, .bt-mini .bt-task, .bt-mini .bt-search',
    ),
  ).flatMap((row) => {
    const foot = row.closest('.bt-mini')?.getBoundingClientRect().bottom ?? 0
    const box = row.getBoundingClientRect()
    return box.top < foot - 0.5 && box.bottom > foot + 0.5
      ? [`${row.textContent.trim()}: the foot crosses it`]
      : []
  })
  return [...pastTheEdge, ...crossedByTheFoot]
}

/** What {@link readSamplePictures} found in the key of the bento grid. */
export interface SamplePicturesReport {
  /** For each sample tile: the height of its picture, its lines, and whether the picture stands on the tile's foot. */
  readonly pictureHeights: number[]
  readonly lines: number[]
  readonly standsOnTheFoot: boolean[]
}

/**
 * Reads the pictures of the two sample tiles of the bento grid's key, Rest and Hover, which the key's words say are
 * cropped by the tile's foot.
 *
 * The specimens' review spec calls it with `page.evaluate`.
 *
 * @returns One entry for each sample tile.
 *
 * @example
 * ```ts
 * const { pictureHeights } = await page.evaluate(readSamplePictures)
 * ```
 */
export function readSamplePictures(): SamplePicturesReport {
  const tiles = Array.from(document.querySelectorAll('.bt-mini-tile'))
  const pictures = tiles.map((tile) => tile.querySelector('.bt-pic'))
  return {
    pictureHeights: pictures.map((picture) =>
      Math.round(picture?.getBoundingClientRect().height ?? 0),
    ),
    lines: pictures.map(
      (picture) => picture?.querySelectorAll('.bt-fake-line').length ?? 0,
    ),
    // The tile has a 1px border under its picture
    standsOnTheFoot: pictures.map(
      (picture, index) =>
        Math.abs(
          (picture?.getBoundingClientRect().bottom ?? 0) -
            ((tiles[index]?.getBoundingClientRect().bottom ?? 0) - 1),
        ) < 1.5,
    ),
  }
}

/** What {@link readBarControls} found in the inset bar's row. */
export interface BarControlsReport {
  /** How many controls of the row are drawn: the others are folded away. */
  readonly drawn: number
  /** One line for each control whose words stand on two lines, or which is taller than a line of a control. */
  readonly broken: string[]
  /** How far the row's content reaches past its own box; zero or less when nothing does. */
  readonly overflow: number
}

/**
 * Reads the row of the inset bar: which of its links and buttons are drawn, whether the words of each stand on one
 * line, and whether the row's content fits its box. The controls of the open dropdown's panel are no part of the row.
 *
 * The specimens' review spec calls it with `page.evaluate`.
 *
 * @returns The controls drawn, the ones that break their words, and the row's overflow.
 *
 * @example
 * ```ts
 * const { drawn, broken } = await page.evaluate(readBarControls)
 * ```
 */
export function readBarControls(): BarControlsReport {
  const row = document.querySelector('nav[aria-label="Main"]')?.children[1]
  /** Counts the lines that the words of a control stand on: the distinct tops of its text. */
  const linesOf = (control: Element): number => {
    const texts: Node[] = []
    const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT)
    // Each piece of text of the control
    while (walker.nextNode()) {
      texts.push(walker.currentNode)
    }
    const tops = texts.flatMap((text) => {
      const range = document.createRange()
      range.selectNodeContents(text)
      return Array.from(range.getClientRects(), (rect) =>
        Math.round(rect.top / 4),
      )
    })
    return new Set(tops).size
  }
  // A control that is folded away has no box, and the dropdown's panel is no part of the row
  const controls = Array.from(row?.querySelectorAll('a, button') ?? []).filter(
    (control) =>
      control.closest('[data-open]') === null &&
      control.getBoundingClientRect().width > 0,
  )
  return {
    drawn: controls.length,
    broken: controls.flatMap((control) => {
      const lines = linesOf(control)
      const height = control.getBoundingClientRect().height
      return lines > 1 || height > 46
        ? [
            `${control.textContent.trim()}: ${String(lines)} lines, ${String(Math.round(height))}px high`,
          ]
        : []
    }),
    overflow: (row?.scrollWidth ?? 0) - (row?.clientWidth ?? 0),
  }
}

/** The selectors of a surface and of the surface that stands inside it. */
export interface SurfacePairSelectors {
  /** The holder's selector. */
  readonly holder: string
  /** The held surface's selector. */
  readonly held: string
}

/** What {@link readSurfacePair} found of a surface and the surface inside it. */
export interface SurfacePairReport {
  /** The radius of the holder's top left corner and of the held surface's, in px. */
  readonly holderRadius: number
  readonly heldRadius: number
  /** The least distance between an edge of the held surface and the holder's edge, in px. */
  readonly gap: number
}

/**
 * Reads the corner radii of a surface and of the surface that stands inside it, and the gap between their edges.
 *
 * The specimens' review spec calls it with `page.evaluate(readSurfacePair, { holder, held })`.
 *
 * @param selectors - The holder's selector and the held surface's.
 * @returns The two radii and the gap.
 * @throws When the page has no such pair.
 *
 * @example
 * ```ts
 * const pair = await page.evaluate(readSurfacePair, { holder: '.vm-strip', held: '.vm-strip .vm-sheet' })
 * ```
 */
export function readSurfacePair(
  selectors: SurfacePairSelectors,
): SurfacePairReport {
  const holder = document.querySelector(selectors.holder)
  const held = document.querySelector(selectors.held)
  // A pair that the page lacks cannot be measured
  if (holder === null || held === null) {
    throw new Error(
      `The page has no pair ${selectors.holder} and ${selectors.held}.`,
    )
  }
  const outer = holder.getBoundingClientRect()
  const inner = held.getBoundingClientRect()
  return {
    holderRadius: parseFloat(getComputedStyle(holder).borderTopLeftRadius),
    heldRadius: parseFloat(getComputedStyle(held).borderTopLeftRadius),
    gap: Math.min(
      inner.left - outer.left,
      inner.top - outer.top,
      outer.right - inner.right,
      outer.bottom - inner.bottom,
    ),
  }
}
