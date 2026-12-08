import type { Page } from '@playwright/test'

/** A place on the screen, in the page's CSS pixels. */
export interface TouchPoint {
  /** Horizontal distance from the viewport's left edge, in CSS pixels. */
  readonly x: number
  /** Vertical distance from the viewport's top edge, in CSS pixels. */
  readonly y: number
}

/** Options for {@link touchEventSwipe}. */
export interface TouchSwipeOptions {
  /** How many move steps the finger takes. Defaults to 10. */
  readonly steps?: number
  /** Delay between move steps, in milliseconds. Defaults to 16. */
  readonly stepDelayMs?: number
}

/** One or more fingers held down, moved and lifted as `PointerEvent`s of type `touch`. */
export interface FingerPointers {
  /** Touches down at each point in order (`pointerId` 1000, 1001, ...). */
  readonly down: (points: readonly TouchPoint[]) => Promise<void>
  /** Moves each active finger to the matching point. */
  readonly move: (points: readonly TouchPoint[]) => Promise<void>
  /** Lifts every active finger from its last place. */
  readonly up: () => Promise<void>
}

/** Options for {@link touchEventHold}. */
export interface TouchHoldOptions {
  /** Optional point to slide the finger to before waiting, to test long-press cancellation. */
  readonly moveTo?: TouchPoint
}

/** Base synthetic pointer id so shimmed capture never collides with native pointers. */
const BASE_POINTER_ID = 1000

/** State kept on `window` between pointer phases in one page. */
interface PointerStore {
  readonly captures: Map<number, Element>
  readonly targets: Map<number, Element>
  readonly lastPoints: Map<number, TouchPoint>
}

/** State kept on `window` between `TouchEvent` phases in one page. */
interface TouchEventStore {
  target: Element | null
  lastPoint: TouchPoint
}

/** Window augmented with synthetic touch state for one page. */
interface TouchHostWindow extends Window {
  __dwPointerStore?: PointerStore
  __dwTouchEventStore?: TouchEventStore
  __dwPointerShimInstalled?: boolean
}

/** Payload sent to the page to start or move synthetic touch pointers. */
interface PointerBatchPayload {
  readonly type: string
  readonly baseId: number
  readonly points: readonly TouchPoint[]
}

/** Payload sent to the page to dispatch one `TouchEvent` phase. */
interface TouchEventPayload {
  readonly type: string
  readonly point: TouchPoint
}

/**
 * Installs an idempotent pointer-capture shim on `Element.prototype` for synthetic pointer ids (`>= baseId`) and
 * returns the page's pointer store. Runs inside the browser page.
 *
 * @param baseId - Lowest synthetic pointer id managed by this helper.
 */
function ensurePointerShimInPage(baseId: number): void {
  const host: TouchHostWindow = window
  // Reuse the store and shim once installed on this document
  if (host.__dwPointerShimInstalled === true) {
    return
  }
  const captures = new Map<number, Element>()
  host.__dwPointerStore = {
    captures,
    targets: new Map<number, Element>(),
    lastPoints: new Map<number, TouchPoint>(),
  }
  const nativeSet = Element.prototype.setPointerCapture
  const nativeRelease = Element.prototype.releasePointerCapture
  const nativeHas = Element.prototype.hasPointerCapture
  Element.prototype.setPointerCapture = function setSyntheticCapture(
    pointerId: number,
  ): void {
    // Route synthetic pointer ids to our capture map instead of throwing NotFoundError
    if (pointerId >= baseId) {
      captures.set(pointerId, this)
      return
    }
    nativeSet.call(this, pointerId)
  }
  Element.prototype.releasePointerCapture = function releaseSyntheticCapture(
    pointerId: number,
  ): void {
    // Remove synthetic pointer captures locally
    if (pointerId >= baseId) {
      captures.delete(pointerId)
      return
    }
    nativeRelease.call(this, pointerId)
  }
  Element.prototype.hasPointerCapture = function hasSyntheticCapture(
    pointerId: number,
  ): boolean {
    // Report capture ownership for synthetic pointer ids
    if (pointerId >= baseId) {
      return captures.get(pointerId) === this
    }
    return nativeHas.call(this, pointerId)
  }
  host.__dwPointerShimInstalled = true
}

/**
 * Dispatches `pointerdown` or `pointermove` events of `pointerType: 'touch'` for each finger in a batch.
 * Runs inside the browser page.
 *
 * @param payload - Event type, base pointer id and coordinates for each finger.
 */
function dispatchPointerBatchInPage(payload: PointerBatchPayload): void {
  const host: TouchHostWindow = window
  const store = host.__dwPointerStore
  // Nothing to dispatch if the shim has not been installed
  if (store === undefined) {
    return
  }
  const isDown = payload.type === 'pointerdown'
  // Dispatch one touch PointerEvent per finger in order
  for (const [index, point] of payload.points.entries()) {
    const pointerId = payload.baseId + index
    const hit = document.elementFromPoint(point.x, point.y) ?? document.body
    const target = isDown ? hit : (store.captures.get(pointerId) ?? hit)
    // Remember initial target on down so later phases always have a fallback
    if (isDown) {
      store.targets.set(pointerId, target)
    }
    store.lastPoints.set(pointerId, point)
    target.dispatchEvent(
      new PointerEvent(payload.type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId,
        pointerType: 'touch',
        isPrimary: index === 0,
        button: isDown ? 0 : -1,
        buttons: 1,
        clientX: point.x,
        clientY: point.y,
        screenX: point.x,
        screenY: point.y,
      }),
    )
  }
}

/**
 * Dispatches `pointerup` events for every active synthetic finger and clears active state.
 * Runs inside the browser page.
 *
 * @param baseId - Lowest synthetic pointer id managed by this helper.
 */
function dispatchPointerUpInPage(baseId: number): void {
  const host: TouchHostWindow = window
  const store = host.__dwPointerStore
  // Nothing to lift if no store exists
  if (store === undefined) {
    return
  }
  const entries = [...store.lastPoints.entries()]
  // Lift each active finger from its captured target or last hit target
  for (const [pointerId, point] of entries) {
    const target =
      store.captures.get(pointerId) ??
      document.elementFromPoint(point.x, point.y) ??
      store.targets.get(pointerId) ??
      document.body
    target.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId,
        pointerType: 'touch',
        isPrimary: pointerId === baseId,
        button: 0,
        buttons: 0,
        clientX: point.x,
        clientY: point.y,
        screenX: point.x,
        screenY: point.y,
      }),
    )
  }
  store.captures.clear()
  store.targets.clear()
  store.lastPoints.clear()
}

/**
 * Records the element at `point` as the target for a `TouchEvent` sequence. Runs inside the browser page.
 *
 * @param point - Viewport coordinates of the initial touch.
 */
function beginTouchTargetInPage(point: TouchPoint): void {
  const host: TouchHostWindow = window
  const target = document.elementFromPoint(point.x, point.y) ?? document.body
  host.__dwTouchEventStore = { target, lastPoint: point }
}

/**
 * Dispatches one `touchstart`, `touchmove` or `touchend` event on the recorded initial hit element, using native
 * `Touch` and `TouchEvent` constructors when present and an equivalent `Event` fallback on engines without them.
 * Runs inside the browser page.
 *
 * @param payload - Touch event type and viewport coordinates.
 */
function dispatchTouchEventInPage(payload: TouchEventPayload): void {
  const host: TouchHostWindow = window
  const target = host.__dwTouchEventStore?.target ?? document.body
  const isEnd = payload.type === 'touchend'
  const init = {
    identifier: 1,
    target,
    clientX: payload.point.x,
    clientY: payload.point.y,
    pageX: payload.point.x + window.scrollX,
    pageY: payload.point.y + window.scrollY,
    screenX: payload.point.x,
    screenY: payload.point.y,
  }
  const buildNative = (): Event => {
    const touch = new Touch(init)
    const active = isEnd ? [] : [touch]
    return new TouchEvent(payload.type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      touches: active,
      targetTouches: active,
      changedTouches: [touch],
    })
  }
  const buildFallback = (): Event => {
    const active = isEnd ? [] : [init]
    const fallback = new Event(payload.type, {
      bubbles: true,
      cancelable: true,
      composed: true,
    })
    Object.defineProperties(fallback, {
      touches: { value: active },
      targetTouches: { value: active },
      changedTouches: { value: [init] },
    })
    return fallback
  }
  // Safari exposes Touch/TouchEvent globals but throws Illegal constructor on `new Touch()`; fall back cleanly
  const buildEvent = (): Event => {
    try {
      return buildNative()
    } catch {
      return buildFallback()
    }
  }
  target.dispatchEvent(buildEvent())
}

/**
 * Creates a DevTools-free touch pointer controller for one page, dispatching `PointerEvent`s of `pointerType: 'touch'`
 * with a synthetic pointer-capture shim so specimens work identically across Chromium, Firefox, WebKit, iPhone and iPad.
 *
 * Called by specs that drag or pinch pointer-driven specimens (whiteboard, node graph, cropper, drag-and-drop, kanban,
 * data grid, spreadsheet, keepsake card, keyframe timeline).
 *
 * @param page - The Playwright page.
 * @returns Controller to press fingers down, move them and lift them.
 *
 * @example
 * ```ts
 * const fingers = touchPointers(page)
 * await fingers.down([{ x: 100, y: 120 }])
 * await fingers.move([{ x: 180, y: 120 }])
 * await fingers.up()
 * ```
 */
export function touchPointers(page: Page): FingerPointers {
  return {
    down: async (points): Promise<void> => {
      await page.evaluate(ensurePointerShimInPage, BASE_POINTER_ID)
      await page.evaluate(dispatchPointerBatchInPage, {
        type: 'pointerdown',
        baseId: BASE_POINTER_ID,
        points,
      })
    },
    move: async (points): Promise<void> => {
      await page.evaluate(dispatchPointerBatchInPage, {
        type: 'pointermove',
        baseId: BASE_POINTER_ID,
        points,
      })
    },
    up: async (): Promise<void> => {
      await page.evaluate(dispatchPointerUpInPage, BASE_POINTER_ID)
    },
  }
}

/**
 * Drags one finger from `from` to `to` in linear steps using `PointerEvent`s of type `touch`, without DevTools.
 *
 * Called by pointer-driven touch drag tests that run across all projects including `iphone` and `ipad`.
 *
 * @param page - The Playwright page.
 * @param from - Starting point in viewport CSS pixels.
 * @param to - Ending point in viewport CSS pixels.
 * @param steps - Number of intermediate move steps. Defaults to 8.
 * @returns Nothing, once the finger lifts.
 *
 * @example
 * ```ts
 * await touchDrag(page, { x: 120, y: 200 }, { x: 220, y: 200 }, 8)
 * ```
 */
export async function touchDrag(
  page: Page,
  from: TouchPoint,
  to: TouchPoint,
  steps = 8,
): Promise<void> {
  const fingers = touchPointers(page)
  await fingers.down([from])
  // Move in even steps from start to end
  for (let step = 1; step <= steps; step += 1) {
    await fingers.move([
      {
        x: from.x + ((to.x - from.x) * step) / steps,
        y: from.y + ((to.y - from.y) * step) / steps,
      },
    ])
  }
  await fingers.up()
}

/**
 * Swipes one finger using `TouchEvent`s (`touchstart`, timed `touchmove` steps, `touchend`), without DevTools.
 *
 * Called by specs whose specimens listen to native `TouchEvent` gestures (such as Base UI `Drawer` swipe-to-dismiss).
 *
 * @param page - The Playwright page.
 * @param from - Starting point in viewport CSS pixels.
 * @param travel - Horizontal and vertical delta to move from `from`.
 * @param options - Optional step count and per-step delay in ms.
 * @returns Nothing, once `touchend` has fired.
 *
 * @example
 * ```ts
 * await touchEventSwipe(page, { x: 200, y: 300 }, { x: 0, y: 400 }, { steps: 20 })
 * ```
 */
export async function touchEventSwipe(
  page: Page,
  from: TouchPoint,
  travel: TouchPoint,
  options: TouchSwipeOptions = {},
): Promise<void> {
  const steps = options.steps ?? 10
  const stepDelayMs = options.stepDelayMs ?? 16
  await page.evaluate(beginTouchTargetInPage, from)
  await page.evaluate(dispatchTouchEventInPage, {
    type: 'touchstart',
    point: from,
  })
  // Emit timed move events along the swipe path so velocity and swipe direction register
  for (let step = 1; step <= steps; step += 1) {
    const point = {
      x: from.x + (travel.x * step) / steps,
      y: from.y + (travel.y * step) / steps,
    }
    await page.evaluate(dispatchTouchEventInPage, {
      type: 'touchmove',
      point,
    })
    await page.waitForTimeout(stepDelayMs)
  }
  await page.evaluate(dispatchTouchEventInPage, {
    type: 'touchend',
    point: { x: from.x + travel.x, y: from.y + travel.y },
  })
}

/**
 * Holds a finger down using `TouchEvent`s (`touchstart`, optional `touchmove`, wait, `touchend`), without DevTools.
 *
 * Called by long-press specs (such as Base UI `ContextMenu` touch long-press and move-cancellation).
 *
 * @param page - The Playwright page.
 * @param point - Point where the finger touches down, in viewport CSS pixels.
 * @param holdMs - How long to hold before lifting, in milliseconds.
 * @param options - Optional destination point to test cancellation when the finger slides.
 * @returns Nothing, once `touchend` has fired.
 *
 * @example
 * ```ts
 * await touchEventHold(page, { x: 100, y: 150 }, 700)
 * ```
 */
export async function touchEventHold(
  page: Page,
  point: TouchPoint,
  holdMs: number,
  options: TouchHoldOptions = {},
): Promise<void> {
  await page.evaluate(beginTouchTargetInPage, point)
  await page.evaluate(dispatchTouchEventInPage, {
    type: 'touchstart',
    point,
  })
  // Move before the hold expires when testing long-press cancellation
  if (options.moveTo !== undefined) {
    await page.evaluate(dispatchTouchEventInPage, {
      type: 'touchmove',
      point: options.moveTo,
    })
  }
  await page.waitForTimeout(holdMs)
  await page.evaluate(dispatchTouchEventInPage, {
    type: 'touchend',
    point: options.moveTo ?? point,
  })
}
