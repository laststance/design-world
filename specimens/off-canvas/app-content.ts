/** The words of the made-up app, Orchard Log, which both layouts of the specimen show. */

/** The id of a destination of the menu. */
export type DestinationId = 'beds' | 'harvest' | 'notes'

/** One destination of the menu and the page it shows. */
export interface Destination {
  /** The destination's id. */
  readonly id: DestinationId
  /** The label on the menu and the heading of the page. */
  readonly label: string
  /** Three lines of made-up content for the page. */
  readonly cards: readonly string[]
}

/** The destinations, in the order the menu lists them. */
export const DESTINATIONS: readonly Destination[] = [
  {
    id: 'beds',
    label: 'Beds',
    cards: [
      'Bed 1: beans, sown last week',
      'Bed 2: carrots, thinned',
      'Bed 3: resting under straw',
    ],
  },
  {
    id: 'harvest',
    label: 'Harvest',
    cards: [
      'Tuesday: 2 kg of beans',
      'Thursday: a bowl of herbs',
      'Saturday: first carrots',
    ],
  },
  {
    id: 'notes',
    label: 'Notes',
    cards: [
      'Water at dusk, not at noon',
      'Move the cold frame in March',
      'Order seed tape',
    ],
  },
]

/** The id of the panel's element, which the menu button says it controls. */
export const PANEL_ID = 'off-canvas-panel'

/** The id of the panel's heading, which names the panel for a screen reader. */
export const PANEL_TITLE_ID = 'off-canvas-title'

/** What each layout of the specimen says in its heading and its first paragraph. */
export const INTRO = {
  phone: {
    title: 'Off canvas: a narrow window',
    text: 'The menu sits off the left edge. The Menu button slides it in over the page with a scrim. Focus moves into the panel, Tab stays inside it, and Escape, the scrim and Close shut it, with focus going back to the Menu button.',
  },
  desktop: {
    title: 'Off canvas: a wide window',
    text: 'The same menu, with the same words, is a plain sidebar beside the content once the window is wide enough. There is no button to open it, no scrim and no trap: it is part of the page, and Tab goes straight through.',
  },
} as const
