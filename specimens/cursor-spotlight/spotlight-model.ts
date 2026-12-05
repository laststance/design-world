/** The box of a card on the screen, in the pixels `getBoundingClientRect` reports. */
interface CardBox {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/** A place inside a card, in pixels from the card's top left corner. */
interface SpotlightPoint {
  readonly x: number
  readonly y: number
}

/** One card of the specimen. */
export interface SpotlightCardData {
  /** The id, unique in the list; the tests find the card by it. */
  readonly id: string
  /** The card's title, which is also the name of its button. */
  readonly title: string
  /** One sentence under the title. */
  readonly body: string
}

/** The cards of the specimen: made up for this site, each with the words of a small community garden's notice board. */
export const SPOTLIGHT_CARDS: readonly SpotlightCardData[] = [
  {
    id: 'trail-maps',
    title: 'Trail maps',
    body: 'Routes through the meadow, with the rest stops and the muddy parts marked.',
  },
  {
    id: 'seed-swaps',
    title: 'Seed swaps',
    body: 'A table of packets to trade on the first Saturday of every month.',
  },
  {
    id: 'rain-log',
    title: 'Rain log',
    body: 'Daily readings kept by the volunteers, back to the first dry spring.',
  },
]

/**
 * Tells whether a pointer is one the spotlight follows. A mouse and a pen rest over a card and move across it; a finger
 * touches and leaves, and a card has no "hover" for it, so the spotlight never lights for one.
 *
 * The card's handlers call it with the `pointerType` of every pointer event.
 *
 * @param pointerType - The event's pointer type: `mouse`, `pen` or `touch`.
 * @returns Whether the spotlight follows it.
 *
 * @example
 * ```ts
 * isTrackingPointer('mouse') // => true
 * isTrackingPointer('touch') // => false
 * ```
 */
export function isTrackingPointer(pointerType: string): boolean {
  return pointerType === 'mouse' || pointerType === 'pen'
}

/**
 * Finds where the pointer is in a card, kept inside the card's box so that a pointer a pixel outside it (a move event
 * that arrives as the pointer leaves) still gives a place on the edge.
 *
 * @param box - The card's box on the screen.
 * @param clientX - The pointer's horizontal place on the screen.
 * @param clientY - The pointer's vertical place on the screen.
 * @returns The place in the card, from 0 to the card's width and height.
 *
 * @example
 * ```ts
 * pointOf({ left: 100, top: 50, width: 300, height: 160 }, 130, 60) // => { x: 30, y: 10 }
 * pointOf({ left: 100, top: 50, width: 300, height: 160 }, 90, 60) // => { x: 0, y: 10 }
 * ```
 */
export function pointOf(
  box: CardBox,
  clientX: number,
  clientY: number,
): SpotlightPoint {
  return {
    x: Math.min(box.width, Math.max(0, clientX - box.left)),
    y: Math.min(box.height, Math.max(0, clientY - box.top)),
  }
}

/**
 * Gives the one place the spotlight stands at for a reader who asked for reduced motion: the middle of the card's top
 * edge. The light is there while a pointer is over the card, and does not follow it.
 *
 * @param box - The card's box on the screen.
 * @returns The place.
 *
 * @example
 * ```ts
 * restingPoint({ left: 100, top: 50, width: 300, height: 160 }) // => { x: 150, y: 0 }
 * ```
 */
export function restingPoint(box: CardBox): SpotlightPoint {
  return { x: box.width / 2, y: 0 }
}
