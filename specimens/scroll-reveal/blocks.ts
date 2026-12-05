/** One block of the made-up trail guide the specimen scrolls. */
export interface RevealBlockData {
  /** The block's id, unique in the list. */
  readonly id: string
  /** The block's title. */
  readonly title: string
  /** One sentence under the title. */
  readonly text: string
  /** The classes of the colour square before the title: a drawing, no picture. */
  readonly swatchClass: string
}

/** The blocks of the page, in order: eight, so that the first screen shows three and five wait below it. */
export const BLOCKS: readonly RevealBlockData[] = [
  {
    id: 'route',
    title: 'Plan the route',
    text: 'Pick the long way round: it passes the quay, the orchard and the old signal post.',
    swatchClass: 'bg-sky-400/80',
  },
  {
    id: 'pack',
    title: 'Pack light',
    text: 'A flask, a folded map and one dry pair of socks. Everything else stays at the door.',
    swatchClass: 'bg-amber-300/80',
  },
  {
    id: 'tide',
    title: 'Check the tide',
    text: 'The shore path is only a path for three hours a day. The board by the gate says which.',
    swatchClass: 'bg-emerald-400/80',
  },
  {
    id: 'lamp',
    title: 'Light the lamp',
    text: 'Dusk comes early on the north side, and the lamp at the stile is yours to light.',
    swatchClass: 'bg-rose-400/80',
  },
  {
    id: 'bridge',
    title: 'Cross the bridge',
    text: 'It sways a little in the wind. That is normal, and so is the knot in your stomach.',
    swatchClass: 'bg-violet-400/80',
  },
  {
    id: 'keeper',
    title: 'Meet the keeper',
    text: 'She knows every step, and she will tell you about the loose ones whether you ask or not.',
    swatchClass: 'bg-teal-300/80',
  },
  {
    id: 'log',
    title: 'Read the log',
    text: 'Every walker leaves one line. Some are wise, most are about sandwiches.',
    swatchClass: 'bg-orange-400/80',
  },
  {
    id: 'dawn',
    title: 'Sail at dawn',
    text: 'The last stretch is by water, and the boat leaves the moment the light is good enough.',
    swatchClass: 'bg-lime-300/80',
  },
]

/** The ids of the blocks, in page order. */
export const BLOCK_IDS: readonly string[] = BLOCKS.map((block) => block.id)
