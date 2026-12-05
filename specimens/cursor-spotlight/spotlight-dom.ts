import { isTrackingPointer, pointOf, restingPoint } from './spotlight-model.ts'

/** What the card's handlers read from a pointer event. */
interface PointerFacts {
  /** The pointer's type: `mouse`, `pen` or `touch`. */
  readonly pointerType: string
  /** The pointer's horizontal place on the screen. */
  readonly clientX: number
  /** The pointer's vertical place on the screen. */
  readonly clientY: number
}

/**
 * Puts the spotlight where the pointer is: it writes the card's `--x` and `--y` in pixels and marks the card
 * `data-pointer`, which is what the card's styles show the light for. A finger lights nothing, and a reader who asked
 * for reduced motion gets the light at one fixed place (the middle of the top edge) instead of one that follows.
 *
 * The card's `onPointerEnter` and `onPointerMove` handlers call it; writing the properties straight onto the element
 * keeps the page from rendering again on every move of a mouse.
 *
 * @param card - The card's frame, the element the styles read the properties from.
 * @param pointer - What the event says of the pointer.
 * @param isReduced - Whether the reader asked for reduced motion.
 *
 * @example
 * ```ts
 * lightCard(frame, { pointerType: 'mouse', clientX: 130, clientY: 60 }, false)
 * frame.style.getPropertyValue('--x') // => '30px'
 * ```
 */
export function lightCard(
  card: HTMLElement,
  pointer: PointerFacts,
  isReduced: boolean,
): void {
  // A finger touches and leaves: a card has no light to follow it with
  if (!isTrackingPointer(pointer.pointerType)) {
    return
  }
  const box = card.getBoundingClientRect()
  const point = isReduced
    ? restingPoint(box)
    : pointOf(box, pointer.clientX, pointer.clientY)
  card.style.setProperty('--x', `${String(point.x)}px`)
  card.style.setProperty('--y', `${String(point.y)}px`)
  card.dataset.pointer = ''
}

/**
 * Puts the light out when the pointer leaves the card: the mark and the two properties go, and the card is as it was at
 * rest.
 *
 * The card's `onPointerLeave` calls it.
 *
 * @param card - The card's frame.
 *
 * @example
 * ```ts
 * darkenCard(frame)
 * frame.hasAttribute('data-pointer') // => false
 * ```
 */
export function darkenCard(card: HTMLElement): void {
  delete card.dataset.pointer
  card.style.removeProperty('--x')
  card.style.removeProperty('--y')
}
