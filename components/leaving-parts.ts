/** The content column of every page, which `theme.css` names `page-content` while the reader leaves the page. */
const CONTENT_COLUMN = '#blume-content'

/** The router's event once the next page has come, just before the browser takes its picture of the page that leaves. */
const AFTER_PREPARATION_EVENT = 'astro:after-preparation'

/** The router's event once a page is in place, the first load included. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/**
 * How many windows tall a column may be and still leave as one picture. A taller one leaves as the picture of its parts
 * in the window: WebKit draws the whole of a named element, and the Variants index with every tile shown (a column of
 * 66 windows at 1280 by 720) kept a press on a tile waiting 600ms for its picture (#900). The longest entries and
 * decisions stand at 5 to 8 windows on a phone, and a picture of 8 windows costs WebKit about 40ms.
 */
const WHOLE_PICTURE_WINDOWS = 8

/** The view-transition name of each part, followed by its place among the parts. */
const PART_NAME = 'page-part-'

/** The view-transition class that `theme.css` gives the leave of the parts, the same as the whole column's. */
const PART_CLASS = 'page-part'

/** The displays whose box stands its children as boxes of their own, one under or beside the other. */
const SPLITTABLE_DISPLAYS: ReadonlySet<string> = new Set([
  'block',
  'flow-root',
  'flex',
  'grid',
])

/**
 * Says whether a box taller than the window can leave as its parts: it lays its children out as boxes of their own (a
 * block, a flex or a grid box, never a table or a box of columns, whose parts a browser cuts into pieces and cannot take
 * a picture of), every one of them stands as a box (no inline element, which a line can break), and no words stand
 * between them, which no part would hold.
 *
 * {@link partsInTheWindow} asks it of each box taller than the window.
 *
 * @param box - The element.
 * @param view - The page's window.
 * @returns Whether its parts can stand for it in the picture.
 *
 * @example
 * ```ts
 * canLeaveAsParts(document.querySelector('.variants-grid'), window) // => true: a grid of tiles
 * canLeaveAsParts(document.querySelector('p'), window) // => false: words and links
 * ```
 */
export function canLeaveAsParts(box: Element, view: Window): boolean {
  const style = view.getComputedStyle(box)
  // A count or a width of columns (a number or a length, where the browser's own is `auto`) makes a box of columns
  const isBoxOfColumns = [style.columnCount, style.columnWidth].some((value) =>
    /^\d/u.test(value),
  )
  const isLaidOutInBoxes =
    SPLITTABLE_DISPLAYS.has(style.display) && !isBoxOfColumns
  const holdsWords = [...box.childNodes].some(
    (node) =>
      node.nodeType === node.TEXT_NODE &&
      (node.textContent ?? '').trim() !== '',
  )
  const holdsInlines = [...box.children].some(
    (child) => view.getComputedStyle(child).display === 'inline',
  )
  return isLaidOutInBoxes && !holdsWords && !holdsInlines
}

/**
 * Lists the boxes of a part of the page that stand in the window, each as small as it can be: a box taller than the
 * window that can leave as its parts ({@link canLeaveAsParts}) gives its own parts in the window instead, and a box of
 * contents only (`display: contents`) gives its children. A box that is not drawn, or stands wholly outside the window,
 * gives nothing.
 *
 * {@link nameTheLeavingParts} calls it on the content column of a page far taller than the window.
 *
 * @param element - The box whose children are looked at.
 * @param view - The page's window.
 * @returns The boxes, in the page's order.
 *
 * @example
 * ```ts
 * partsInTheWindow(document.querySelector('#blume-content'), window) // => [the filters, twelve tiles]
 * ```
 */
export function partsInTheWindow(element: Element, view: Window): Element[] {
  return [...element.children].flatMap((child) => {
    // A box of contents only stands its children in its place
    if (view.getComputedStyle(child).display === 'contents') {
      return partsInTheWindow(child, view)
    }
    const box = child.getBoundingClientRect()
    // A box that is not drawn, or stands wholly above or below the window, is no part of the picture
    if (box.height === 0 || box.bottom <= 0 || box.top >= view.innerHeight) {
      return []
    }
    // A box taller than the window gives its own parts in the window, where it can
    if (box.height > view.innerHeight && canLeaveAsParts(child, view)) {
      return partsInTheWindow(child, view)
    }
    return [child]
  })
}

/**
 * Has the browser take its picture of the page the reader leaves from what the window shows, where the content column
 * is far taller than the window ({@link WHOLE_PICTURE_WINDOWS}): the column loses the name `theme.css` gives it, and
 * each of its parts in the window ({@link partsInTheWindow}) takes a name of its own and the class whose leave
 * `theme.css` draws as the column's, so that the page goes as one picture would. A column within that height leaves as
 * one picture, as before.
 *
 * {@link installLeavingParts} calls it as the router has the next page, before the browser takes its picture.
 *
 * @param page - The page's document.
 * @param view - The page's window.
 * @returns The elements it named, the column first; none where the column leaves whole, or there is none.
 *
 * @example
 * ```ts
 * nameTheLeavingParts(document, window) // => [the column, the filters, twelve tiles] on the whole Variants index
 * ```
 */
export function nameTheLeavingParts(
  page: Document,
  view: Window,
): HTMLElement[] {
  const column = page.querySelector<HTMLElement>(CONTENT_COLUMN)
  // No column, or one short enough to leave as one picture
  if (
    column === null ||
    column.getBoundingClientRect().height <=
      WHOLE_PICTURE_WINDOWS * view.innerHeight
  ) {
    return []
  }
  column.style.setProperty('view-transition-name', 'none')
  // Only an element of HTML has a style of its own to take a name
  const parts = partsInTheWindow(column, view).filter(
    (part) => part instanceof HTMLElement,
  )
  parts.forEach((part, index) => {
    part.style.setProperty(
      'view-transition-name',
      `${PART_NAME}${String(index)}`,
    )
    part.style.setProperty('view-transition-class', PART_CLASS)
  })
  return [column, ...parts]
}

/**
 * Takes the names of {@link nameTheLeavingParts} away from the elements that still stand in the page: a move called
 * off after the names were given leaves the page on screen, where a named element would be a layer of its own, and the
 * next move would give its names a second time.
 *
 * {@link installLeavingParts} calls it before it names anew and once each page is in place.
 *
 * @param named - The elements named for the last move.
 */
function forgetTheLeavingParts(named: readonly HTMLElement[]): void {
  // Each element named for the last move, gone with its page or still standing
  for (const element of named) {
    element.style.removeProperty('view-transition-name')
    element.style.removeProperty('view-transition-class')
  }
}

/**
 * Names the parts of a long page that the window shows each time the reader leaves a page ({@link nameTheLeavingParts}),
 * and takes the names away again once the next page is in place. One listener on the document hears every move the
 * router makes.
 *
 * `SiteHeader.astro` runs it once per page load from its bundled script.
 *
 * @param view - The page's window.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installLeavingParts(window)
 * ```
 */
export function installLeavingParts(view: Window): () => void {
  const listeners = new AbortController()
  let named: readonly HTMLElement[] = []
  view.document.addEventListener(
    AFTER_PREPARATION_EVENT,
    () => {
      forgetTheLeavingParts(named)
      named = nameTheLeavingParts(view.document, view)
    },
    { signal: listeners.signal },
  )
  view.document.addEventListener(
    PAGE_LOAD_EVENT,
    () => {
      forgetTheLeavingParts(named)
      named = []
    },
    { signal: listeners.signal },
  )
  return (): void => {
    listeners.abort()
  }
}
