/** One postcard of the made-up gallery: a name, a few words about it and a drawn tile. */
export interface Postcard {
  /** The postcard's id, unique in the list. */
  readonly id: string
  /** The postcard's name, which the card and the detail view both show. */
  readonly name: string
  /** One sentence the detail view shows under the name. */
  readonly note: string
  /** The classes of the tile: a gradient, so the tile is a drawing and no picture. */
  readonly tileClass: string
}

/**
 * The postcards of the gallery, in order. Every name and sentence is made up for this site, and the tiles are gradients, so
 * nothing in the gallery is anyone else's picture.
 */
export const POSTCARDS: readonly Postcard[] = [
  {
    id: 'cedar-ridge',
    name: 'Cedar Ridge',
    note: 'A path along the top of the hill, where the wind sorts the needles into neat little heaps.',
    tileClass: 'bg-linear-to-br from-emerald-400 to-teal-700',
  },
  {
    id: 'lantern-bay',
    name: 'Lantern Bay',
    note: 'The boats hang a lamp each at dusk, and for an hour the water looks like a string of beads.',
    tileClass: 'bg-linear-to-br from-amber-300 to-orange-600',
  },
  {
    id: 'plum-hollow',
    name: 'Plum Hollow',
    note: 'A valley that smells of jam in late summer, with one bench and a very patient dog.',
    tileClass: 'bg-linear-to-br from-fuchsia-400 to-purple-700',
  },
  {
    id: 'saffron-dunes',
    name: 'Saffron Dunes',
    note: 'The sand turns the colour of the spice at noon, and the footprints are gone by the afternoon.',
    tileClass: 'bg-linear-to-br from-yellow-300 to-amber-600',
  },
  {
    id: 'birch-row',
    name: 'Birch Row',
    note: "Twelve white trunks in a line along the canal, each one carved with someone's initials.",
    tileClass: 'bg-linear-to-br from-sky-300 to-indigo-600',
  },
  {
    id: 'harbor-mist',
    name: 'Harbour Mist',
    note: 'On still mornings the cranes stand in the fog like tall, quiet guests waiting for a bell.',
    tileClass: 'bg-linear-to-br from-slate-300 to-cyan-700',
  },
]

/**
 * Finds a postcard by its id.
 *
 * The reducer calls it to name the card in the sentence that says what a press did, and the detail view calls it to
 * draw the card that is open.
 *
 * @param id - The postcard's id.
 * @returns The postcard.
 * @throws When no postcard has the id, which is a mistake of the caller.
 *
 * @example
 * ```ts
 * postcardById('birch-row').name // => 'Birch Row'
 * ```
 */
export function postcardById(id: string): Postcard {
  const postcard = POSTCARDS.find((candidate) => candidate.id === id)
  // An id outside the list is a mistake of the caller, not something to draw around
  if (postcard === undefined) {
    throw new Error(`The gallery has no postcard with the id ${id}.`)
  }
  return postcard
}
