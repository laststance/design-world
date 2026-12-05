import type { Point, Size } from './canvas-model.ts'

/**
 * Reads the size of the canvas's viewport from the page, which the model needs to find its middle and its edges.
 *
 * The specimen calls it whenever an action depends on where the viewport's middle or edge is: adding an object, a key
 * zoom, Show all and bringing a focused object into view.
 *
 * @param viewport - The viewport element, or `null` before it is on the page.
 * @returns Its width and height in pixels; 0 by 0 before it is on the page.
 *
 * @example
 * ```ts
 * viewportSizeOf(viewportElement) // => { width: 1104, height: 448 }
 * ```
 */
export function viewportSizeOf(viewport: Element | null): Size {
  // Before the viewport is on the page it has no size
  if (viewport === null) {
    return { width: 0, height: 0 }
  }
  const { width, height } = viewport.getBoundingClientRect()
  return { width, height }
}

/**
 * Turns a place of the page into a place of the viewport: pixels from its top left corner.
 *
 * Every pointer and wheel handler of the canvas reads its pointer through it.
 *
 * @param viewport - The viewport element.
 * @param client - A pointer event's `clientX` and `clientY`.
 * @returns The place in the viewport's own pixels.
 *
 * @example
 * ```ts
 * localPointOf(viewportElement, { x: 340, y: 260 }) // => { x: 100, y: 60 } when the viewport starts at 240, 200
 * ```
 */
export function localPointOf(viewport: Element, client: Point): Point {
  const { left, top } = viewport.getBoundingClientRect()
  return { x: client.x - left, y: client.y - top }
}

/**
 * Finds an object's element in the canvas.
 *
 * @param root - The element that holds the objects, or `null` before it is on the page.
 * @param id - The object's id.
 * @returns The element, or `null` when the canvas has none.
 */
function elementOfObject(
  root: ParentNode | null,
  id: string | null,
): HTMLElement | null {
  // Nothing asked for, or the canvas is not on the page yet
  if (root === null || id === null) {
    return null
  }
  return root.querySelector<HTMLElement>(`[data-object-id="${id}"]`)
}

/**
 * Gives an object the focus: an object that was just added, or that comes back from a text edit, is a new element, and
 * the reader's place must stay with it.
 *
 * The specimen calls it right after each render that added an object or ended an edit, and after a press on an object.
 *
 * @param root - The element that holds the objects, or `null` before it is on the page.
 * @param id - The object's id, or `null` when nothing asked for focus.
 *
 * @example
 * ```ts
 * focusObject(viewportElement, 'note-3')
 * ```
 */
export function focusObject(root: ParentNode | null, id: string | null): void {
  elementOfObject(root, id)?.focus({ preventScroll: true })
}

/**
 * Scrolls the page to an object that the camera has just brought into the viewport: the browser scrolled the page
 * towards the focused object while it still lay outside the clipped viewport, where it had no place to scroll to.
 *
 * The specimen calls it after it has panned the camera to a focused object.
 *
 * @param root - The element that holds the objects, or `null` before it is on the page.
 * @param id - The object's id.
 *
 * @example
 * ```ts
 * showObjectOnPage(viewportElement, 'note-2')
 * ```
 */
export function showObjectOnPage(root: ParentNode | null, id: string): void {
  elementOfObject(root, id)?.scrollIntoView({
    block: 'nearest',
    inline: 'nearest',
  })
}
