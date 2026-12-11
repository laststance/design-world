import { useEffect, useReducer, useRef, useState } from 'react'
import type { ReactElement, RefObject } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocus } from '../shared/hand-focus.ts'
import { ArrowIcon } from '../shared/popup-icons.tsx'

import { ARTICLE_BLOCKS } from './article.ts'
import type { ArticleBlock } from './article.ts'
import {
  BLOCK_COUNT,
  COMBO_WINDOW_MS,
  comboReducer,
  markedCount,
  remainingMs,
  starsOf,
  startingComboState,
} from './combo-model.ts'
import { ComboKey } from './ComboKey.tsx'

/** How often the combo's clock is read, in milliseconds. */
const CLOCK_INTERVAL_MS = 250

/** The gem's button: 44 px square, with the focus ring on the gem inside it. */
const GEM_BUTTON_CLASS =
  'group relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60'

/** The stage-clear card's heading, which takes the focus from Next page: the ring stands off its words. */
const STAGE_CLEAR_HEADING_CLASS =
  'rounded text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'

/** The gem itself: a diamond that fills when its block is marked. */
const GEM_CLASS =
  'size-5 rotate-45 rounded-sm border-2 border-neutral-400 bg-neutral-900 group-hover:border-white group-active:brightness-[0.82] group-aria-pressed:border-fuchsia-300 group-aria-pressed:bg-fuchsia-400 group-aria-pressed:group-hover:bg-fuchsia-300 group-aria-pressed:group-active:bg-fuchsia-600 motion-safe:transition-colors motion-safe:duration-150'

/** What {@link StarIcon} draws. */
interface StarIconProps {
  /** Whether the star is filled (earned) or only an outline (not earned). */
  readonly isFilled: boolean
}

/**
 * One star of the stage-clear card, drawn as a shape so that no machine face decides how wide it is: filled when it is
 * earned, an outline when it is not. Hidden from assistive technology, because the card's `aria-label` says "2 of 3
 * stars".
 *
 * Only the stage-clear card of this specimen draws it.
 *
 * @param props - Whether the star is filled.
 * @returns The star.
 *
 * @example
 * ```tsx
 * <StarIcon isFilled />
 * ```
 */
function StarIcon({ isFilled }: StarIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-7 text-fuchsia-300"
      fill={isFilled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.5"
      viewBox="0 0 16 16"
    >
      <path d="M8 1.5l1.9 4.2 4.6.5-3.4 3.1 1 4.5L8 11.5l-4.1 2.3 1-4.5L1.5 6.2l4.6-.5z" />
    </svg>
  )
}

/** What {@link BlockBody} draws. */
interface BlockBodyProps {
  /** The block to draw. */
  readonly block: ArticleBlock
}

/**
 * Draws what a block of the page holds: a paragraph, the route as a row of stops, a numbered list or a small table.
 *
 * @param props - The block.
 * @returns The block's content.
 */
function BlockBody({ block }: BlockBodyProps): ReactElement {
  // A route is a row of stops joined by arrows
  if (block.kind === 'route') {
    return (
      <p
        aria-label={block.lines.join(', then ')}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-neutral-900 p-3 text-sm"
        role="img"
      >
        {block.lines.map((stop, index) => (
          <span aria-hidden="true" className="contents" key={stop}>
            {index > 0 ? (
              <ArrowIcon
                className="size-4 text-neutral-400"
                direction="right"
              />
            ) : null}
            <span className="rounded-lg border border-white/25 px-2.5 py-1">
              {stop}
            </span>
          </span>
        ))}
      </p>
    )
  }
  // A list is numbered
  if (block.kind === 'list') {
    return (
      <ol className="grid gap-1">
        {block.lines.map((line, index) => (
          <li key={line}>
            <span className="text-neutral-400">{index + 1}. </span>
            {line}
          </li>
        ))}
      </ol>
    )
  }
  // A table has a header row and a row for each station, and its cells break between words only: the block's anywhere let
  // a column shrink to its letters ("Statio" over "n" at 342px)
  if (block.kind === 'table') {
    return (
      <table className="w-full border-collapse text-sm wrap-normal">
        <thead>
          <tr className="bg-neutral-900">
            {['Station', 'Looks at', 'If it stops'].map((heading) => (
              <th
                className="border border-white/15 p-2 text-left font-semibold"
                key={heading}
                scope="col"
              >
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.lines.map((line) => {
            const [station, looksAt, ifItStops] = line.split('|')
            return (
              <tr key={line}>
                <th
                  className="border border-white/15 p-2 text-left font-medium"
                  scope="row"
                >
                  {station}
                </th>
                <td className="border border-white/15 p-2">{looksAt}</td>
                <td className="border border-white/15 p-2">{ifItStops}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }
  return <p>{block.lines.join(' ')}</p>
}

/**
 * Reading progress as gems and a combo: a made-up page of five blocks, each with a gem beside it. Pressing a gem marks
 * its block as read; marks that come within ten seconds of each other build a combo, shown in the bar with a line that
 * runs down the time left, and a gap longer than that ends it. Marking every block shows "Perfect", and "Next page"
 * ends the reading with a stage-clear card, whose heading takes the focus in its place: stars for how much was read, and
 * the best combo. "Read again" starts over, and "Next page" in its place takes the focus (issue #626); each hand-over
 * draws the keyboard's ring only after a key. Every change is also said in words in a status line, so that nothing depends on colour or motion; the
 * burst on a fresh gem moves only when motion is allowed.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `reading-progress--combo-gems`.
 *
 * @returns The page, its status bar, its gems and its key.
 *
 * @example
 * ```tsx
 * <ComboGems />
 * ```
 */
export default function ComboGems(): ReactElement {
  const [state, dispatch] = useReducer(
    comboReducer,
    undefined,
    startingComboState,
  )
  const [now, setNow] = useState(() => Date.now())
  const stageClearRef = useRef<HTMLHeadingElement>(null)
  // Whether a stage-clear card has stood on the page, whose room the page keeps after Read again
  const [hasCleared, setHasCleared] = useState(false)
  const nextPageRef = useRef<HTMLButtonElement>(null)
  // The clock runs while the page is open, so that the combo's line runs down and a late combo ends
  useEffect(() => {
    const timer = setInterval(() => {
      const time = Date.now()
      setNow(time)
      dispatch({ type: 'tick', now: time })
    }, CLOCK_INTERVAL_MS)
    return (): void => {
      clearInterval(timer)
    }
  }, [])
  const count = markedCount(state)
  const percentLeft = (remainingMs(state, now) / COMBO_WINDOW_MS) * 100
  const stars = starsOf(state)
  // The status line says in words what the gems and the bar show
  let statusLine = 'Nothing marked yet.'
  // Each state of the reading says its own words
  if (state.isFinished) {
    statusLine = `Stage clear. ${count} of ${BLOCK_COUNT} blocks read, best combo ×${state.maxCombo}.`
  } else if (count === BLOCK_COUNT) {
    statusLine = `Perfect: every block read. Combo ×${state.combo}.`
  } else if (state.combo > 0) {
    statusLine = `Combo ×${state.combo}. ${count} of ${BLOCK_COUNT} blocks read.`
  } else if (state.maxCombo > 0) {
    statusLine = `The combo ended. ${count} of ${BLOCK_COUNT} blocks read.`
  } else if (count > 0) {
    statusLine = `${count} of ${BLOCK_COUNT} blocks read.`
  }

  return (
    <AppScreen layout="document">
      {/* Nothing of the page anchors the window's scroll: the card that Read again took away above the window's part
          moved the anchor, and the browser scrolled the page 134px under the pointer to follow it (#657) */}
      <div className="mx-auto flex w-full max-w-[46rem] min-w-0 flex-col gap-4 p-4 text-neutral-100 [overflow-anchor:none] md:p-6">
        <header>
          <h1 className="text-lg font-semibold">
            How a returned book finds its shelf
          </h1>
          <p data-specimen-intro className="mt-1 text-sm text-neutral-300">
            Press the gem beside a block when you have read it. Marks within ten
            seconds of each other build a combo.
          </p>
        </header>
        <div className="sticky top-0 z-10 grid gap-2 rounded-xl border border-white/15 bg-neutral-900 px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-semibold tabular-nums">
            <span>Combo ×{state.combo}</span>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 rotate-45 rounded-[2px] bg-fuchsia-400"
              />
              {count} / {BLOCK_COUNT}
            </span>
          </div>
          <div
            aria-hidden="true"
            className="h-1.5 overflow-hidden rounded-full bg-white/10"
          >
            <div
              className="h-full w-full bg-fuchsia-400 motion-safe:transition-[translate] motion-safe:duration-300"
              style={{ translate: `${String(percentLeft - 100)}% 0` }}
            />
          </div>
        </div>
        <ol className="grid gap-3">
          {ARTICLE_BLOCKS.map((block, index) => {
            const isMarked = state.marked[index] === true
            return (
              <li
                className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2"
                key={block.title}
              >
                <button
                  aria-label={`Mark "${block.title}" as read`}
                  aria-pressed={isMarked}
                  className={GEM_BUTTON_CLASS}
                  disabled={state.isFinished}
                  onClick={() => {
                    dispatch({ type: 'toggle', index, now: Date.now() })
                  }}
                  type="button"
                >
                  {state.lastMarkedIndex === index ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-1.5 hidden rounded-full bg-fuchsia-400/60 motion-safe:block motion-safe:animate-ping"
                    />
                  ) : null}
                  <span aria-hidden="true" className={GEM_CLASS} />
                </button>
                <div className="min-w-0 pt-2.5 wrap-anywhere">
                  <BlockBody block={block} />
                </div>
              </li>
            )
          })}
        </ol>
        <p
          className="text-sm font-medium text-fuchsia-200 tabular-nums"
          role="status"
        >
          {statusLine}
        </p>
        {state.isFinished ? (
          <StageClear
            count={count}
            headingRef={stageClearRef}
            maxCombo={state.maxCombo}
            onReadAgain={() => {
              flushSync(() => {
                dispatch({ type: 'reset' })
              })
              // Read again goes with the stage-clear card: Next page in its place takes the focus, never the page body
              handFocus(nextPageRef.current, { preventScroll: true })
            }}
            stars={stars}
          />
        ) : (
          <button
            className="inline-flex min-h-11 items-center justify-self-start rounded-lg border border-white/40 bg-neutral-800 px-5 font-semibold hover:bg-neutral-700 active:bg-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
            onClick={() => {
              flushSync(() => {
                dispatch({ type: 'finish' })
                // The card's room is kept from now on, so that Read again draws Next page and the unseen copy at once
                setHasCleared(true)
              })
              // Next page goes with its press: the stage-clear card's heading in its place takes the focus, never the page
              // body, and where it stands: near the window's foot the browser scrolled it 131 to 265px up (#657)
              handFocus(stageClearRef.current, { preventScroll: true })
            }}
            ref={nextPageRef}
            type="button"
          >
            Next page
          </button>
        )}
        <ComboKey />
        {/* The page keeps its height at its foot once a card has cleared: Read again gives the card's room back to Next
            page, and an unseen copy of the card stands here so that a reader at the page's end is not pulled up 134px */}
        {hasCleared && !state.isFinished ? (
          <div aria-hidden="true" className="invisible" inert>
            <StageClear count={count} maxCombo={state.maxCombo} stars={stars} />
          </div>
        ) : null}
      </div>
    </AppScreen>
  )
}

/** What {@link StageClear} draws. */
interface StageClearProps {
  /** How many blocks were read. */
  readonly count: number
  /** The longest combo of the reading. */
  readonly maxCombo: number
  /** How many of the three stars the reading earned. */
  readonly stars: number
  /** The heading's ref, which takes the focus from Next page; none for the unseen copy that holds the card's room. */
  readonly headingRef?: RefObject<HTMLHeadingElement | null>
  /** Starts the reading over; none for the unseen copy, whose button does nothing. */
  readonly onReadAgain?: () => void
}

/**
 * The stage-clear card that ends a reading: its heading, its stars, the count and the best combo, and Read again.
 *
 * {@link ComboGems} draws it in place of Next page, and an unseen copy of it at the page's foot after Read again, which
 * holds the card's room.
 *
 * @param props - The reading's figures, and the heading's ref and Read again's answer of the live card.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <StageClear count={5} maxCombo={4} stars={3} />
 * ```
 */
function StageClear({
  count,
  maxCombo,
  stars,
  headingRef,
  onReadAgain,
}: StageClearProps): ReactElement {
  return (
    <section
      aria-label="Stage clear"
      className="grid justify-items-start gap-2 rounded-xl border border-fuchsia-300 bg-fuchsia-950 p-4"
    >
      <h2 className={STAGE_CLEAR_HEADING_CLASS} ref={headingRef} tabIndex={-1}>
        Stage clear
      </h2>
      <p aria-label={`${stars} of 3 stars`} className="flex gap-1" role="img">
        {[0, 1, 2].map((star) => (
          <StarIcon isFilled={star < stars} key={star} />
        ))}
      </p>
      <p className="text-sm">
        {count} of {BLOCK_COUNT} blocks read · best combo ×{maxCombo}
      </p>
      <button
        className="inline-flex min-h-11 items-center rounded-lg border border-white/40 bg-white/10 px-4 font-semibold hover:bg-white/20 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150"
        onClick={onReadAgain}
        type="button"
      >
        Read again
      </button>
    </section>
  )
}
