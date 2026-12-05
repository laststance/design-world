import type { SpecimenState } from '../../lib/specimen-states.ts'

/** The genres the hub's chips filter by. */
export type Genre = 'puzzle' | 'arcade' | 'racing'

/** The genres in the order the chips stand. */
export const GENRES: readonly Genre[] = ['puzzle', 'arcade', 'racing']

/** One row of a game's leaderboard. */
interface ScoreRow {
  /** The player's made-up name; the reader's own row is "You". */
  readonly name: string
  /** The score. */
  readonly score: number
}

/** A made-up game the hub lists and the drawer describes. */
export interface Game {
  /** The id the tiles and the drawer share. */
  readonly id: string
  /** The game's title. */
  readonly title: string
  /** Who made it. */
  readonly maker: string
  /** The genre the chips filter by. */
  readonly genre: Genre
  /** The words on the tags under the title. */
  readonly tags: readonly string[]
  /** The age mark: a chip with words, never a picture alone. */
  readonly ageMark: string
  /** The reader's best score. */
  readonly best: number
  /** The reader's place among players, as the words show it. */
  readonly rank: string
  /** The share of players the reader is ahead of, as the badge says "Top 41%". */
  readonly topPercent: number
  /** How many points more reach the top quarter. */
  readonly pointsToTopQuarter: number
  /** The other names on the leaderboard. */
  readonly leaders: readonly ScoreRow[]
  /** One sentence on how to play. */
  readonly howToPlay: string
}

/** The seven made-up games of the hub, written for this specimen. */
export const GAMES: readonly Game[] = [
  {
    id: 'marble-mill',
    title: 'Marble Mill',
    maker: 'Tinkerdock Studio',
    genre: 'puzzle',
    tags: ['Puzzle', 'Match 3'],
    ageMark: 'Age 3+',
    best: 38,
    rank: '6,118',
    topPercent: 41,
    pointsToTopQuarter: 76,
    leaders: [
      { name: 'Pebble', score: 120 },
      { name: 'Sedge', score: 96 },
    ],
    howToPlay:
      'Slide the marbles along the grooves and line up three of one colour to clear them.',
  },
  {
    id: 'tile-tumble',
    title: 'Tile Tumble',
    maker: 'Harbourlight',
    genre: 'puzzle',
    tags: ['Puzzle', 'Relaxing'],
    ageMark: 'Age 3+',
    best: 54,
    rank: '2,904',
    topPercent: 22,
    pointsToTopQuarter: 0,
    leaders: [
      { name: 'Juniper', score: 140 },
      { name: 'Pebble', score: 101 },
    ],
    howToPlay:
      'Tilt the board so that matching tiles fall together, and clear the whole board before the tiles run out.',
  },
  {
    id: 'word-orchard',
    title: 'Word Orchard',
    maker: 'Quillwood',
    genre: 'puzzle',
    tags: ['Puzzle', 'Words'],
    ageMark: 'Age 7+',
    best: 12,
    rank: '9,730',
    topPercent: 63,
    pointsToTopQuarter: 88,
    leaders: [
      { name: 'Sedge', score: 99 },
      { name: 'Kestrel', score: 87 },
    ],
    howToPlay:
      'Pick letters from the trees to spell words, and longer words ripen more fruit.',
  },
  {
    id: 'cloud-hop',
    title: 'Cloud Hop',
    maker: 'Nimbus and Wren',
    genre: 'arcade',
    tags: ['Arcade', 'One tap'],
    ageMark: 'Age 3+',
    best: 27,
    rank: '4,402',
    topPercent: 35,
    pointsToTopQuarter: 41,
    leaders: [
      { name: 'Kestrel', score: 88 },
      { name: 'Juniper', score: 72 },
    ],
    howToPlay:
      'Tap to jump from cloud to cloud, and hold the tap a little longer for a higher hop.',
  },
  {
    id: 'bead-slide',
    title: 'Bead Slide',
    maker: 'Tinkerdock Studio',
    genre: 'arcade',
    tags: ['Arcade', 'Quick'],
    ageMark: 'Age 3+',
    best: 61,
    rank: '1,277',
    topPercent: 14,
    pointsToTopQuarter: 0,
    leaders: [
      { name: 'Pebble', score: 210 },
      { name: 'Sedge', score: 160 },
    ],
    howToPlay:
      'Slide the beads onto the string in the order shown before the timer at the top runs out.',
  },
  {
    id: 'lantern-run',
    title: 'Lantern Run',
    maker: 'Harbourlight',
    genre: 'racing',
    tags: ['Racing', 'Night'],
    ageMark: 'Age 7+',
    best: 9,
    rank: '12,008',
    topPercent: 78,
    pointsToTopQuarter: 112,
    leaders: [
      { name: 'Juniper', score: 131 },
      { name: 'Kestrel', score: 124 },
    ],
    howToPlay:
      'Steer along the dark road with the lantern and collect the lamps before they burn out.',
  },
  {
    id: 'kite-circuit',
    title: 'Kite Circuit',
    maker: 'Nimbus and Wren',
    genre: 'racing',
    tags: ['Racing', 'Wind'],
    ageMark: 'Age 3+',
    best: 33,
    rank: '5,516',
    topPercent: 47,
    pointsToTopQuarter: 64,
    leaders: [
      { name: 'Sedge', score: 109 },
      { name: 'Pebble', score: 95 },
    ],
    howToPlay:
      'Lean into the wind to fly your kite round the circuit, and cut the corners where the air is calm.',
  },
]

/** The ids of the games the staff pick shows in turn. */
export const STAFF_PICK_IDS: readonly string[] = [
  'marble-mill',
  'cloud-hop',
  'lantern-run',
]

/** What the drawer remembers: whether it is out, and the game it describes. */
interface DrawerState {
  /** Whether the drawer is out over the stage. */
  readonly isOpen: boolean
  /** The game it describes: the one a tile chose last, or the first before any was chosen. */
  readonly gameId: string
}

/** What happens to the drawer, from a tile, the edge handle, the close button or Escape. */
type DrawerEvent =
  /** A tile of the hub was pressed: the drawer comes out on that game. */
  | { readonly type: 'choose'; readonly id: string }
  /** The edge handle was pressed: the drawer comes out or goes back. */
  | { readonly type: 'toggle' }
  /** The close button or Escape was pressed. */
  | { readonly type: 'close' }

/**
 * Gives the state the drawer starts in: out in the `open` state, back in the `closed` one, describing the first game.
 *
 * @param initialState - The state the specimen starts in.
 * @returns The drawer's first state.
 *
 * @example
 * ```ts
 * initialDrawerState('open') // => { isOpen: true, gameId: 'marble-mill' }
 * ```
 */
export function initialDrawerState(initialState: SpecimenState): DrawerState {
  return { isOpen: initialState === 'open', gameId: GAMES[0]?.id ?? '' }
}

/**
 * Moves the drawer on one event: a tile brings it out on its game (and leaves it out), the handle flips it, the close
 * button puts it back. The game it describes is kept while it is back, so that the handle brings out what was there.
 *
 * The specimen's component runs it as its reducer.
 *
 * @param state - The state before the event.
 * @param event - What happened.
 * @returns The state after the event.
 *
 * @example
 * ```ts
 * nextDrawerState({ isOpen: false, gameId: 'marble-mill' }, { type: 'choose', id: 'cloud-hop' })
 * // => { isOpen: true, gameId: 'cloud-hop' }
 * ```
 */
export function nextDrawerState(
  state: DrawerState,
  event: DrawerEvent,
): DrawerState {
  // A tile names the game, and the drawer comes out on it
  if (event.type === 'choose') {
    return { isOpen: true, gameId: event.id }
  }
  // The handle flips the drawer and keeps the game
  if (event.type === 'toggle') {
    return { ...state, isOpen: !state.isOpen }
  }
  // Closing keeps the game too
  return { ...state, isOpen: false }
}

/**
 * Finds a game by its id.
 *
 * @param id - A game's id.
 * @returns The game, or the first one for an id the hub does not hold.
 * @throws When the hub holds no game at all.
 *
 * @example
 * ```ts
 * gameById('cloud-hop').title // => 'Cloud Hop'
 * ```
 */
export function gameById(id: string): Game {
  const found = GAMES.find((game) => game.id === id) ?? GAMES[0]
  // The list is never empty; a list that were would be a mistake of this file
  if (found === undefined) {
    throw new Error('The hub holds no game.')
  }
  return found
}

/**
 * Narrows the hub's list by the words in the search field and by the genre chip that is on.
 *
 * @param query - What the reader typed; empty for every game.
 * @param genre - The genre that is on, or `null` for every genre.
 * @returns The games whose title or tags hold every word of the query, and that have the genre.
 *
 * @example
 * ```ts
 * filterGames('hop', null).map((game) => game.id) // => ['cloud-hop']
 * ```
 */
export function filterGames(query: string, genre: Genre | null): Game[] {
  const words = query.toLowerCase().split(/\s+/u).filter(Boolean)
  return GAMES.filter((game) => {
    const haystack = `${game.title} ${game.tags.join(' ')}`.toLowerCase()
    return (
      (genre === null || game.genre === genre) &&
      words.every((word) => haystack.includes(word))
    )
  })
}

/**
 * Steps the staff pick on to the next game, round to the first after the last.
 *
 * @param index - Which pick shows now.
 * @returns The index of the next one.
 *
 * @example
 * ```ts
 * nextPickIndex(2) // => 0
 * ```
 */
export function nextPickIndex(index: number): number {
  return (index + 1) % STAFF_PICK_IDS.length
}

/**
 * Adds a game to the installed ones, or takes it off when it is there.
 *
 * @param installed - The ids installed now.
 * @param id - The game's id.
 * @returns The ids after the press.
 *
 * @example
 * ```ts
 * toggleInstalled(['cloud-hop'], 'cloud-hop') // => []
 * ```
 */
export function toggleInstalled(
  installed: readonly string[],
  id: string,
): string[] {
  return installed.includes(id)
    ? installed.filter((own) => own !== id)
    : [...installed, id]
}
