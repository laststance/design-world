import { Button } from '@base-ui/react/button'
import { Collapsible } from '@base-ui/react/collapsible'
import type { ReactElement, RefObject } from 'react'

import {
  GIVE_CLASS,
  QUIET_CLASS,
  SECTION_CHEVRON_CLASS,
  SECTION_PANEL_CLASS,
  SECTION_TRIGGER_CLASS,
  TAG_CLASS,
} from './edge-handle-class-names.ts'
import type { Game } from './edge-handle-model.ts'
import { GameArt } from './GameArt.tsx'

/** What {@link GameDrawerContent} draws. */
interface GameDrawerContentProps {
  /** The game the drawer describes. */
  readonly game: Game
  /** Whether the game is installed, which the Install button says. */
  readonly isInstalled: boolean
  /** The id of the heading that names the drawer. */
  readonly headingId: string
  /** The ref of the Close button, so that the specimen can put focus on it. */
  readonly closeRef: RefObject<HTMLButtonElement | null>
  /** Called when Install is pressed. */
  readonly onToggleInstalled: () => void
  /** Called when Close is pressed. */
  readonly onClose: () => void
}

/** The chevron of a collapsible section's row. */
function SectionChevron(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={SECTION_CHEVRON_CLASS}
      viewBox="0 0 24 24"
    >
      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * The drawer's content for one game: its picture, title, maker and tags with an age mark, the Install button, a profile
 * card with the reader's best score and a hexagon badge, and two sections that open and close on their own rows
 * (the leaderboard and how to play), so that a long drawer stays short until the reader asks for more.
 *
 * The edge-handle specimen renders it inside its drawer.
 *
 * @param props - The game, whether it is installed, the heading's id, the Close button's ref and the two actions.
 * @returns The drawer's content.
 *
 * @example
 * ```tsx
 * <GameDrawerContent closeRef={ref} game={game} headingId="h" isInstalled={false} onClose={close} onToggleInstalled={toggle} />
 * ```
 */
export function GameDrawerContent({
  game,
  isInstalled,
  headingId,
  closeRef,
  onToggleInstalled,
  onClose,
}: GameDrawerContentProps): ReactElement {
  return (
    <div className="grid content-start gap-4">
      <div className="flex items-start gap-3">
        <GameArt className="size-16 rounded-xl" id={game.id} />
        <div className="grid min-w-0 flex-1 gap-1">
          <h2
            className="text-lg leading-tight font-semibold text-neutral-50"
            id={headingId}
          >
            {game.title}
          </h2>
          <p className="text-sm text-neutral-300">{game.maker}</p>
          <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
            {game.tags.map((tag) => (
              <li className={TAG_CLASS} key={tag}>
                {tag}
              </li>
            ))}
          </ul>
        </div>
        <Button className={QUIET_CLASS} onClick={onClose} ref={closeRef}>
          <span className={GIVE_CLASS}>Close</span>
        </Button>
      </div>
      <div className="flex items-center justify-between gap-3 border-y border-white/10 py-3">
        <span className={TAG_CLASS}>{game.ageMark}</span>
        <Button
          className={`${QUIET_CLASS} data-installed:border-emerald-400/70 data-installed:bg-emerald-400/15`}
          data-installed={isInstalled ? '' : undefined}
          onClick={onToggleInstalled}
        >
          <span className={GIVE_CLASS}>
            {isInstalled ? 'Installed' : 'Install'}
          </span>
        </Button>
      </div>
      <section
        aria-labelledby="profile-title"
        className="rounded-xl bg-white/5 p-4"
      >
        <h3
          className="text-sm font-semibold text-neutral-50"
          id="profile-title"
        >
          My profile
        </h3>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="grid gap-0.5">
            <p className="text-sm text-neutral-200">Best score</p>
            <p className="text-3xl font-semibold text-neutral-50 tabular-nums">
              {game.best}
            </p>
            <p className="text-sm text-neutral-300">
              Rank <span className="tabular-nums">{game.rank}</span>
            </p>
          </div>
          <span
            aria-label={`Top ${String(game.topPercent)} percent of players`}
            className="grid size-24 shrink-0 place-items-center bg-indigo-300/80 text-center text-indigo-950 [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]"
            role="img"
          >
            <span
              aria-hidden="true"
              className="grid text-xs leading-tight font-semibold uppercase"
            >
              Top
              <span className="text-xl tabular-nums">{game.topPercent}%</span>
            </span>
          </span>
        </div>
        <p className="mt-3 text-sm text-neutral-300">
          {game.pointsToTopQuarter === 0
            ? 'You are in the top quarter.'
            : `Score ${String(game.pointsToTopQuarter)} more to reach the top 25%.`}
        </p>
      </section>
      <Collapsible.Root>
        <Collapsible.Trigger className={SECTION_TRIGGER_CLASS}>
          Leaderboard
          <SectionChevron />
        </Collapsible.Trigger>
        <Collapsible.Panel className={SECTION_PANEL_CLASS}>
          <ol className="grid gap-1.5">
            {[...game.leaders, { name: 'You', score: game.best }].map((row) => (
              <li className="flex justify-between gap-3" key={row.name}>
                <span>{row.name}</span>
                <span className="tabular-nums">{row.score}</span>
              </li>
            ))}
          </ol>
        </Collapsible.Panel>
      </Collapsible.Root>
      <Collapsible.Root>
        <Collapsible.Trigger className={SECTION_TRIGGER_CLASS}>
          How to play
          <SectionChevron />
        </Collapsible.Trigger>
        <Collapsible.Panel className={SECTION_PANEL_CLASS}>
          <p>{game.howToPlay}</p>
        </Collapsible.Panel>
      </Collapsible.Root>
    </div>
  )
}
