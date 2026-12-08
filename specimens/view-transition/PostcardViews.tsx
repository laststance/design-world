import type { ReactElement, RefObject } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'

import {
  BACK_BUTTON_CLASS,
  CARD_CLASS,
  DETAIL_CLASS,
  DETAIL_NOTE_CLASS,
  DETAIL_TITLE_CLASS,
  GRID_CLASS,
  HERO_CLASS,
  HILL_CLASS,
  SUN_CLASS,
  TILE_CLASS,
} from './class-names.ts'
import type { Postcard } from './postcards.ts'

/** The name the shared tile carries in both views, which the browser pairs into one moving picture. */
const SHARED_NAME = 'hero'

/** What {@link Tile} draws. */
interface TileProps {
  /** The postcard the tile is for. */
  readonly postcard: Postcard
  /** The size and shape of the tile: {@link TILE_CLASS} in the list, {@link HERO_CLASS} in the detail view. */
  readonly sizeClass: string
  /** Whether the tile carries the shared name. At most one tile of the page does: two with one name cancel the transition. */
  readonly isShared: boolean
}

/**
 * The drawn tile of a postcard: a gradient with a sun and a hill. When it carries the shared name, the browser treats it as
 * the one picture that both views have and moves it from the list's place to the detail view's place.
 *
 * The grid and the detail view draw it.
 *
 * @param props - The postcard, the size and whether the tile carries the shared name.
 * @returns The tile.
 *
 * @example
 * ```tsx
 * <Tile isShared postcard={POSTCARDS[0]} sizeClass={TILE_CLASS} />
 * ```
 */
function Tile({ postcard, sizeClass, isShared }: TileProps): ReactElement {
  return (
    <span
      className={`${sizeClass} ${postcard.tileClass}`}
      data-shared={isShared ? SHARED_NAME : undefined}
      // The name is on the one tile that takes part, and on no other
      style={isShared ? { viewTransitionName: SHARED_NAME } : undefined}
    >
      <span className={HILL_CLASS} />
      <span className={SUN_CLASS} />
    </span>
  )
}

/** What {@link GalleryGrid} draws. */
interface GalleryGridProps {
  /** The postcards, in order. */
  readonly postcards: readonly Postcard[]
  /** The postcard whose tile carries the shared name, or `null` when none does. */
  readonly sharedId: string | null
  /** Whether a transition is on its way: the cards wait. */
  readonly isRunning: boolean
  /** Called with the id of the card that was pressed. */
  readonly onOpen: (id: string) => void
  /** Where the grid keeps its cards, so that the focus can come back to the one that was opened. */
  readonly cardRefs: RefObject<Map<string, HTMLButtonElement>>
}

/**
 * The list view: a grid of cards, each a button with a tile above the postcard's name. A press opens the postcard. A card
 * that is pressed while a transition runs does nothing, and says so by being dashed and dim; it stays on the Tab path.
 *
 * The specimen draws it while the list is on screen.
 *
 * @param props - The postcards, the shared one, whether a transition runs, the press handler and the card store.
 * @returns The grid.
 *
 * @example
 * ```tsx
 * <GalleryGrid cardRefs={cardRefs} isRunning={false} onOpen={open} postcards={POSTCARDS} sharedId={null} />
 * ```
 */
export function GalleryGrid({
  postcards,
  sharedId,
  isRunning,
  onOpen,
  cardRefs,
}: GalleryGridProps): ReactElement {
  return (
    <ul className={GRID_CLASS}>
      {postcards.map((postcard, index) => (
        <li key={postcard.id}>
          <button
            aria-disabled={isRunning}
            className={`${CARD_CLASS} w-full`}
            data-disabled={isRunning ? '' : undefined}
            // The first card is where the reader's work starts when the stage lets them in
            data-specimen-start={index === 0 ? '' : undefined}
            onClick={() => {
              // A press while a transition runs has nothing to start
              if (!isRunning) {
                onOpen(postcard.id)
              }
            }}
            ref={(element) => {
              // The store follows the cards that are on screen
              if (element === null) {
                cardRefs.current.delete(postcard.id)
              } else {
                cardRefs.current.set(postcard.id, element)
              }
            }}
            type="button"
          >
            <Tile
              isShared={postcard.id === sharedId}
              postcard={postcard}
              sizeClass={TILE_CLASS}
            />
            <span>{postcard.name}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** What {@link DetailView} draws. */
interface DetailViewProps {
  /** The postcard that is open. */
  readonly postcard: Postcard
  /** Whether a transition is on its way: Back waits. */
  readonly isRunning: boolean
  /** Called when Back is pressed. */
  readonly onBack: () => void
  /** Where the view keeps Back, so that the focus can move to it when the view opens. */
  readonly backRef: RefObject<HTMLButtonElement | null>
}

/**
 * The detail view of one postcard: Back, the tile drawn large, the name and a sentence. The large tile carries the shared
 * name, so it is the other end of the tile that was pressed in the list.
 *
 * The specimen draws it while a postcard is open.
 *
 * @param props - The postcard, whether a transition runs, the Back handler and the Back button's store.
 * @returns The view.
 *
 * @example
 * ```tsx
 * <DetailView backRef={backRef} isRunning={false} onBack={close} postcard={POSTCARDS[1]} />
 * ```
 */
export function DetailView({
  postcard,
  isRunning,
  onBack,
  backRef,
}: DetailViewProps): ReactElement {
  return (
    <article aria-label={postcard.name} className={DETAIL_CLASS}>
      <button
        aria-disabled={isRunning}
        className={BACK_BUTTON_CLASS}
        data-disabled={isRunning ? '' : undefined}
        data-specimen-start=""
        onClick={() => {
          // A press while a transition runs has nothing to start
          if (!isRunning) {
            onBack()
          }
        }}
        ref={backRef}
        type="button"
      >
        <ArrowIcon className="size-4" direction="left" />
        Back to the list
      </button>
      <Tile isShared postcard={postcard} sizeClass={HERO_CLASS} />
      <div className="flex flex-col gap-1">
        <h2 className={DETAIL_TITLE_CLASS}>{postcard.name}</h2>
        <p className={DETAIL_NOTE_CLASS}>{postcard.note}</p>
      </div>
    </article>
  )
}
