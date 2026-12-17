import { Button } from '@base-ui/react/button'
import { Input } from '@base-ui/react/input'
import { useState } from 'react'
import type { ReactElement } from 'react'

import {
  CHIP_CLASS,
  GIVE_CLASS,
  QUIET_CLASS,
  SEARCH_CLASS,
  TILE_CLASS,
  TILE_GRID_CLASS,
  TILE_SECTION_CLASS,
  TILE_TITLE_CLASS,
  tileArtAspectOf,
  tileItemClassOf,
} from './edge-handle-class-names.ts'
import {
  filterGames,
  GAMES,
  GENRES,
  gameById,
  nextPickIndex,
  STAFF_PICK_IDS,
} from './edge-handle-model.ts'
import type { Game, Genre } from './edge-handle-model.ts'
import { GameArt } from './GameArt.tsx'

/** What {@link HubPanel} needs of the drawer it hangs. */
interface HubPanelProps {
  /** The id of the drawer's element, which every tile says it controls. */
  readonly drawerId: string
  /** Whether the drawer is out. */
  readonly isDrawerOpen: boolean
  /** The id of the game the drawer describes. */
  readonly drawerGameId: string
  /** Called with a game's id when its tile is pressed. */
  readonly onChoose: (id: string) => void
}

/** What {@link GameTile} draws. */
interface GameTileProps {
  readonly game: Game
  /** Whether the drawer is out on this game, which the tile says with `aria-expanded`. */
  readonly isOpenOnThis: boolean
  readonly drawerId: string
  readonly onChoose: (id: string) => void
  /** Aspect-ratio classes for the tile artwork; defaults to a square for fixed-width slots. */
  readonly artAspectClass?: string
}

/**
 * One tile of the hub: a game's picture over its title, the whole tile a button that brings the drawer out on that
 * game. It says whether the drawer shows it (`aria-expanded`) and what it controls.
 *
 * The hub renders one for "Jump back in" and one for each game that the search and the chips leave.
 *
 * @param props - The game, whether the drawer is out on it, the drawer's id and what a press does.
 * @returns The tile.
 *
 * @example
 * ```tsx
 * <GameTile drawerId="drawer" game={GAMES[0]} isOpenOnThis={false} onChoose={choose} />
 * ```
 */
function GameTile({
  game,
  isOpenOnThis,
  drawerId,
  onChoose,
  artAspectClass = 'aspect-square',
}: GameTileProps): ReactElement {
  return (
    <Button
      aria-controls={drawerId}
      aria-expanded={isOpenOnThis}
      className={TILE_CLASS}
      onClick={() => {
        onChoose(game.id)
      }}
    >
      <GameArt className={`${artAspectClass} w-full rounded-lg`} id={game.id} />
      <span className={`${GIVE_CLASS} ${TILE_TITLE_CLASS}`}>{game.title}</span>
    </Button>
  )
}

/**
 * The hub: the panel the drawer hangs from. A search field and genre chips narrow the list, the staff pick steps on
 * with its own button (no timer moves it), and a game's tile brings the drawer out on that game. A search that leaves
 * nothing says so and offers to clear itself.
 *
 * The edge-handle specimen renders it inside its hub section, at the right of its stage.
 *
 * @param props - The drawer's id, whether it is out, the game it describes and what a tile press does.
 * @returns The hub's content, headed by the h1 "hub-title".
 *
 * @example
 * ```tsx
 * <HubPanel drawerGameId="cloud-hop" drawerId="drawer" isDrawerOpen onChoose={choose} />
 * ```
 */
export function HubPanel({
  drawerId,
  isDrawerOpen,
  drawerGameId,
  onChoose,
}: HubPanelProps): ReactElement {
  const [query, setQuery] = useState('')
  const [genre, setGenre] = useState<Genre | null>(null)
  const [pickIndex, setPickIndex] = useState(0)
  const games = filterGames(query, genre)
  const pick = gameById(STAFF_PICK_IDS[pickIndex] ?? '')
  const jumpBack = GAMES[0]

  return (
    <>
      <div className="flex min-h-11 items-center justify-between">
        <h1 className="text-base font-semibold text-neutral-50" id="hub-title">
          Sorrelquoll
        </h1>
        <span aria-hidden="true" className="flex gap-3 text-neutral-400">
          <svg
            className="size-4 shrink-0 fill-none stroke-current stroke-2"
            viewBox="0 0 24 24"
          >
            <path
              d="M12 3v10m-4 0h8l-1.5 3h-5zM12 16v5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <svg
            className="size-4 shrink-0 fill-none stroke-current stroke-2"
            viewBox="0 0 24 24"
          >
            <path d="M5 12h14" strokeLinecap="round" />
          </svg>
        </span>
      </div>
      <Input
        aria-label="Search games"
        className={SEARCH_CLASS}
        onChange={(event) => {
          setQuery(event.currentTarget.value)
        }}
        placeholder="Search games"
        type="search"
        value={query}
      />
      <div aria-label="Genres" className="flex flex-wrap gap-2" role="group">
        {GENRES.map((own) => (
          <Button
            aria-pressed={genre === own}
            className={CHIP_CLASS}
            key={own}
            onClick={() => {
              setGenre((current) => (current === own ? null : own))
            }}
          >
            <span className={`${GIVE_CLASS} capitalize`}>{own}</span>
          </Button>
        ))}
      </div>
      <section aria-labelledby="pick-title" className="grid gap-2">
        <h2 className="text-sm font-semibold text-neutral-50" id="pick-title">
          Staff pick
        </h2>
        <Button
          aria-controls={drawerId}
          aria-expanded={isDrawerOpen && drawerGameId === pick.id}
          className="group grid min-h-11 w-full cursor-pointer gap-2 rounded-xl p-1 text-left hover:bg-white/10 active:brightness-[.82] aria-expanded:bg-white/10 aria-expanded:hover:bg-white/20 motion-safe:transition-[background-color,filter] motion-safe:duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          onClick={() => {
            onChoose(pick.id)
          }}
        >
          <GameArt className="aspect-[16/9] w-full rounded-lg" id={pick.id} />
          <span className={`${GIVE_CLASS} grid gap-0.5 px-0.5`}>
            <span className="text-sm font-semibold text-neutral-50">
              {pick.title}
            </span>
            <span className="text-sm text-neutral-300">
              {pick.tags.join(', ')}, by {pick.maker}
            </span>
          </span>
        </Button>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-neutral-300 tabular-nums">
            {pickIndex + 1} of {STAFF_PICK_IDS.length}
          </p>
          <Button
            className={QUIET_CLASS}
            onClick={() => {
              setPickIndex(nextPickIndex)
            }}
          >
            <span className={GIVE_CLASS}>Next pick</span>
          </Button>
        </div>
      </section>
      <section aria-labelledby="back-title" className="grid gap-2">
        <h2 className="text-sm font-semibold text-neutral-50" id="back-title">
          Jump back in
        </h2>
        {jumpBack === undefined ? null : (
          <div className="w-1/3">
            <GameTile
              drawerId={drawerId}
              game={jumpBack}
              isOpenOnThis={isDrawerOpen && drawerGameId === jumpBack.id}
              onChoose={onChoose}
            />
          </div>
        )}
      </section>
      <section aria-labelledby="more-title" className={TILE_SECTION_CLASS}>
        <h2 className="text-sm font-semibold text-neutral-50" id="more-title">
          Recommended for you
        </h2>
        {games.length === 0 ? (
          <div
            className="grid justify-items-start gap-2 rounded-xl bg-white/5 p-3"
            role="status"
          >
            <p className="text-sm text-neutral-200">
              No game matches. Clear the search or pick another genre.
            </p>
            <Button
              className={QUIET_CLASS}
              onClick={() => {
                setQuery('')
                setGenre(null)
              }}
            >
              <span className={GIVE_CLASS}>Clear</span>
            </Button>
          </div>
        ) : (
          <ul className={TILE_GRID_CLASS}>
            {games.map((game, index) => (
              <li
                className={tileItemClassOf(index, games.length)}
                key={game.id}
              >
                <GameTile
                  artAspectClass={tileArtAspectOf(index, games.length)}
                  drawerId={drawerId}
                  game={game}
                  isOpenOnThis={isDrawerOpen && drawerGameId === game.id}
                  onChoose={onChoose}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
