import type { CSSProperties } from 'react'

import type { Camera, CanvasObject } from './canvas-model.ts'

/** How wide the focus ring and the selection ring are on the screen, whatever the zoom. */
const RING_WIDTH_PX = 3

/** How far the focus ring stands off an object's edge on the screen, whatever the zoom. */
const RING_GAP_PX = 5

/** The distance between two dots of the grid on the plane, in world units. */
const GRID_CELL = 32

/** The viewport's style: the dot grid that moves with the camera, the zoom factor and the two ring lengths. */
interface ViewportStyle extends CSSProperties {
  /** The width of the focus and selection rings, in the scaled layer's own units. */
  readonly '--ring-width': string
  /** How far the focus ring stands off an object, in the scaled layer's own units. */
  readonly '--ring-gap': string
  /** The current zoom scale, so each object's `::after` hit area stays at least 44 px on screen at low zoom. */
  readonly '--zoom': string
}

/**
 * Draws the plane's dot grid for a camera: dots a fixed distance apart on the plane, so that they move with the
 * content when the view pans and spread when it zooms in. The grid is what shows the reader that the view is moving
 * over something when no object is in sight.
 *
 * The viewport and the state key's samples of a canvas both take it.
 *
 * @param camera - The camera.
 * @returns The background of a canvas at that camera.
 *
 * @example
 * ```ts
 * gridStyle({ x: 10, y: 20, zoom: 2 }).backgroundSize // => '64px 64px'
 * ```
 */
export function gridStyle(camera: Camera): CSSProperties {
  const cell = `${String(GRID_CELL * camera.zoom)}px`
  return {
    backgroundImage:
      'radial-gradient(circle, rgb(255 255 255 / 0.22) 1px, transparent 1.6px)',
    backgroundSize: `${cell} ${cell}`,
    backgroundPosition: `${String(camera.x)}px ${String(camera.y)}px`,
  }
}

/**
 * Works out the style of the viewport for a camera: its grid, and the width of the rings divided by the zoom, because
 * the layer that holds the objects is scaled by the zoom and a ring of 3 px there would be 0.75 px at 25 percent.
 *
 * @param camera - The camera.
 * @returns The viewport's style.
 *
 * @example
 * ```ts
 * viewportStyle({ x: 0, y: 0, zoom: 0.5 })['--ring-width'] // => '6px'
 * ```
 */
export function viewportStyle(camera: Camera): ViewportStyle {
  return {
    ...gridStyle(camera),
    '--ring-width': `${String(RING_WIDTH_PX / camera.zoom)}px`,
    '--ring-gap': `${String(RING_GAP_PX / camera.zoom)}px`,
    '--zoom': String(camera.zoom),
  }
}

/**
 * Writes the transform that puts the layer of objects where the camera says: the origin of the plane at the camera's
 * place, scaled by its zoom.
 *
 * @param camera - The camera.
 * @returns A CSS transform.
 *
 * @example
 * ```ts
 * worldTransform({ x: -48, y: 0, zoom: 1.25 }) // => 'translate(-48px, 0px) scale(1.25)'
 * ```
 */
export function worldTransform(camera: Camera): string {
  return `translate(${String(camera.x)}px, ${String(camera.y)}px) scale(${String(camera.zoom)})`
}

/**
 * Writes the style that puts one object at its place on the plane and gives it its size.
 *
 * @param object - The object.
 * @returns Its size and its transform, in the scaled layer's own units.
 *
 * @example
 * ```ts
 * objectStyle({ id: 'note-1', kind: 'note', x: 20, y: 28, width: 160, height: 120, text: '' }).transform // => 'translate(20px, 28px)'
 * ```
 */
export function objectStyle(object: CanvasObject): CSSProperties {
  return {
    width: object.width,
    height: object.height,
    transform: `translate(${String(object.x)}px, ${String(object.y)}px)`,
  }
}
