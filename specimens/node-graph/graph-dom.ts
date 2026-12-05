import type { FocusTarget, Point } from './graph-types.ts'

/** The attribute that marks a node's title button, by the node's id: where a node's focus lives. */
const NODE_HANDLE_ATTRIBUTE = 'data-node-handle'

/** The attribute that marks an Add button, which the focus goes to when no node is left. */
const ADD_BUTTON_ATTRIBUTE = 'data-add-node'

/** The id of the hidden sentence that tells what the keys do on a node; each node's title names it as its description. */
export const NODE_HINT_ID = 'node-hint'

/** The id of the hidden sentence that tells what Enter does on a port; each port names it as its description. */
export const PORT_HINT_ID = 'port-hint'

/** The id of the hidden sentence that tells what the keys do on a line's handle; each handle names it as its description. */
export const LINE_HINT_ID = 'line-hint'

/**
 * Turns a place on the screen into a place on the canvas: the pointer's position less the canvas's own corner, so that
 * a canvas the page has scrolled under the pointer still gives the point the nodes are laid out in.
 *
 * The pointer hook calls it for every pointer event of a node drag or a line.
 *
 * @param canvas - The canvas element, or `null` before it is on the page.
 * @param clientX - The pointer's x on the screen.
 * @param clientY - The pointer's y on the screen.
 * @returns The place on the canvas; the screen place itself while there is no canvas.
 *
 * @example
 * ```ts
 * canvasPointOf(canvasElement, 300, 220) // => { x: 250, y: 180 } for a canvas whose corner is at 50, 40
 * ```
 */
export function canvasPointOf(
  canvas: HTMLElement | null,
  clientX: number,
  clientY: number,
): Point {
  // The canvas is not on the page yet: there is no corner to measure from
  if (canvas === null) {
    return { x: clientX, y: clientY }
  }
  const { left, top } = canvas.getBoundingClientRect()
  return { x: clientX - left, y: clientY - top }
}

/**
 * Gives the focus to what a step said it should go to: a node's title button, or the first Add button. A node that
 * was just added or a name just finished is a new element, so the reader's place is put back on purpose.
 *
 * The specimen calls it right after each render that added, removed or renamed something.
 *
 * @param root - The element that holds the whole specimen, or `null` before it is on the page.
 * @param target - Where to put the focus, or `null` when nothing asked for it.
 *
 * @example
 * ```ts
 * focusTarget(rootElement, { type: 'node', nodeId: 'tone-1' })
 * ```
 */
export function focusTarget(
  root: HTMLElement | null,
  target: FocusTarget | null,
): void {
  // Nothing asked for focus, or the specimen is not on the page yet
  if (root === null || target === null) {
    return
  }
  const selector =
    target.type === 'node'
      ? `[${NODE_HANDLE_ATTRIBUTE}="${target.nodeId}"]`
      : `[${ADD_BUTTON_ATTRIBUTE}]`
  root.querySelector<HTMLElement>(selector)?.focus()
}
