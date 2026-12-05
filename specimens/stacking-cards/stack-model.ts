/** Where the first card sticks, in pixels below the top of the scroll box. */
const STICKY_START_PX = 12

/**
 * How much lower each next card sticks than the one before it. A covered card keeps this much of its top edge in view,
 * as a step of the pile, so it is also the height of a card's title row.
 */
const STICKY_STEP_PX = 40

/** How far a card may be from its sticking place and still count as stuck: the browser rounds a box to the pixel. */
const STUCK_TOLERANCE_PX = 1

/** One card of the pile. */
interface StackCardData {
  /** The id, unique in the list; the tests find the card by it. */
  readonly id: string
  /** The card's title, which sits in the strip that stays in view when the card is covered. */
  readonly title: string
  /** The card's sentence, written for this site. */
  readonly body: string
  /** The card's opaque background: a later card lies over an earlier one, so none may let the one below show through. */
  readonly backgroundClass: string
}

/** The four cards of the pile: the steps of a made-up seed-saving club's year. */
export const STACK_CARDS: readonly StackCardData[] = [
  {
    id: 'gather',
    title: 'Gather',
    body: 'In late summer members pick the best pods and spread them to dry on paper, one variety to a sheet.',
    backgroundClass: 'bg-neutral-800',
  },
  {
    id: 'sort',
    title: 'Sort',
    body: 'Winter evenings go to sorting: plump seeds are kept, split ones are composted and every packet gets a label.',
    backgroundClass: 'bg-stone-800',
  },
  {
    id: 'swap',
    title: 'Swap',
    body: 'On the first Saturday of spring the club lays the packets on one long table and members trade a packet for a packet.',
    backgroundClass: 'bg-zinc-700',
  },
  {
    id: 'sow',
    title: 'Sow',
    body: 'Trays go onto the windowsills and the cycle starts again, with a note of what grew best.',
    backgroundClass: 'bg-slate-700',
  },
]

/** Where a card of the pile stands. */
export type CardStatus = 'arriving' | 'stuck' | 'covered'

/**
 * Tells how far below the top of the scroll box the card with this number sticks.
 *
 * Each card's own `top` is this value, which is why the cards stack with a step between them.
 *
 * @param index - The card's place in the pile, from 0.
 * @returns The distance in pixels.
 *
 * @example
 * ```ts
 * stickyTopOf(0) // => 12
 * stickyTopOf(2) // => 92
 * ```
 */
export function stickyTopOf(index: number): number {
  return STICKY_START_PX + index * STICKY_STEP_PX
}

/**
 * Tells where each card of the pile stands, from where each one is now: a card that has not reached its sticking place
 * is arriving; one that has is stuck, unless a later card has also reached its place, which then lies over it and it is
 * covered.
 *
 * The scroll box's handler calls it after every scroll with the card positions it reads.
 *
 * @param offsets - Each card's distance below the top of the scroll box now, in pixels, in the pile's order.
 * @returns One status for each card, in the same order.
 *
 * @example
 * ```ts
 * statusesOf([12, 160, 280, 400]) // => ['stuck', 'arriving', 'arriving', 'arriving']
 * statusesOf([12, 52, 120, 240]) // => ['covered', 'stuck', 'arriving', 'arriving']
 * ```
 */
export function statusesOf(offsets: readonly number[]): CardStatus[] {
  const reached = offsets.map(
    (offset, index) => offset <= stickyTopOf(index) + STUCK_TOLERANCE_PX,
  )
  const lastReached = reached.lastIndexOf(true)
  return reached.map((isReached, index) => {
    // A card that has not got to its place is still on its way
    if (!isReached) {
      return 'arriving'
    }
    // The last card to get to its place is the one on top of the pile; the ones before it lie under it
    return index === lastReached ? 'stuck' : 'covered'
  })
}

/**
 * Tells the number of the card on top of the pile, from 1, for the readout under the box.
 *
 * @param statuses - The statuses of every card, in the pile's order.
 * @returns The card's number, or 1 when no card has reached its place.
 *
 * @example
 * ```ts
 * topCardNumber(['covered', 'stuck', 'arriving', 'arriving']) // => 2
 * ```
 */
export function topCardNumber(statuses: readonly CardStatus[]): number {
  return Math.max(1, statuses.lastIndexOf('stuck') + 1)
}
