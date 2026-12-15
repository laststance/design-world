import type { ReactElement } from 'react'

import {
  PRESS_LIST_CLASS,
  TABLE_CAPTION_CLASS,
  TABLE_CELL_CLASS,
  TABLE_CLASS,
  TABLE_HEAD_CLASS,
  TABLE_META_CLASS,
  TABLE_ROW_HEAD_CLASS,
} from './class-names.ts'
import {
  DISTANCE_KEYS,
  DISTANCE_LABELS,
  INPUT_KINDS,
  INPUT_LABELS,
  SIZE_KEYS,
  SIZE_LABELS,
  conditionLabel,
  describeRun,
  difficultyOf,
  formatBits,
  formatMilliseconds,
  runSentence,
  summariseCells,
} from './fitts-model.ts'
import type { InputKind, Press, RunSummary } from './fitts-model.ts'

/** How many of the latest presses the running list shows. */
const LIST_LENGTH = 9

/** What {@link KindNote} draws. */
interface KindNoteProps {
  /** The way of pressing the note is under. */
  readonly input: InputKind
  /** What the run shows, or `null` before two targets were pressed. */
  readonly summary: RunSummary | null
}

/**
 * The words under a table: why the keyboard's times stand apart, a request for a second target, or what the reader's own
 * presses show (the fastest, the slowest and what a bit of difficulty cost).
 *
 * {@link KindTable} draws it under each table.
 *
 * @param props - The way of pressing and what the run shows.
 * @returns The paragraph.
 *
 * @example
 * ```tsx
 * <KindNote input="pointer" summary={null} />
 * ```
 */
function KindNote({ input, summary }: KindNoteProps): ReactElement {
  // The keyboard's times are about Tab stops, not about distance
  if (input === 'keyboard') {
    return (
      <p className="text-sm text-neutral-300">
        The keyboard reaches the target with one Tab, whatever its size or
        distance, so these times say nothing about the law and are kept apart.
      </p>
    )
  }
  // One target is nothing to compare with
  if (summary === null) {
    return (
      <p className="text-sm text-neutral-300">
        Press two different targets to see which was faster.
      </p>
    )
  }
  return (
    <p className="text-sm text-neutral-100" data-fitts-summary={input}>
      {runSentence(summary)}
    </p>
  )
}

/** What {@link KindTable} draws. */
interface KindTableProps {
  /** Every press of the run. */
  readonly presses: readonly Press[]
  /** The way of pressing this table is of. */
  readonly input: InputKind
}

/**
 * The table of one way of pressing: the mean time of each of the nine targets, with its index of difficulty, and under it
 * what those times show. Each way of pressing has a table of its own, so a keyboard time never joins a mouse time.
 *
 * {@link Results} draws one for each way of pressing the reader has used.
 *
 * @param props - The presses and the way of pressing.
 * @returns The table and its summary.
 *
 * @example
 * ```tsx
 * <KindTable input="pointer" presses={presses} />
 * ```
 */
function KindTable({ presses, input }: KindTableProps): ReactElement {
  const cells = summariseCells(presses, input)
  const summary = describeRun(presses, input)
  return (
    <div className="flex flex-col gap-2" data-fitts-table={input}>
      <table className={TABLE_CLASS}>
        <caption className={TABLE_CAPTION_CLASS}>
          {INPUT_LABELS[input]}: mean time of each target
        </caption>
        <thead>
          <tr>
            <th className={TABLE_HEAD_CLASS} scope="col">
              Size
            </th>
            {DISTANCE_KEYS.map((distance) => (
              <th className={TABLE_HEAD_CLASS} key={distance} scope="col">
                {DISTANCE_LABELS[distance]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SIZE_KEYS.map((size) => (
            <tr key={size}>
              <th className={TABLE_ROW_HEAD_CLASS} scope="row">
                {SIZE_LABELS[size]}
              </th>
              {DISTANCE_KEYS.map((distance) => {
                const cell = cells.find(
                  (candidate) =>
                    candidate.condition.size === size &&
                    candidate.condition.distance === distance,
                )
                const meanMs = cell?.meanMs ?? null
                return (
                  <td
                    className={TABLE_CELL_CLASS}
                    data-fitts-cell={`${size}-${distance}`}
                    key={distance}
                  >
                    {meanMs === null ? (
                      <>
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">no press yet</span>
                      </>
                    ) : (
                      <span>{formatMilliseconds(meanMs)}</span>
                    )}
                    <span className={TABLE_META_CLASS}>
                      {formatBits(difficultyOf({ size, distance }))}
                      {/* One press or none says no count */}
                      {cell === undefined || cell.count <= 1
                        ? ''
                        : ` · ${cell.count} presses`}
                    </span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <KindNote input={input} summary={summary} />
    </div>
  )
}

/** What {@link Results} draws. */
interface ResultsProps {
  /** Every press the reader has made since Reset. */
  readonly presses: readonly Press[]
}

/**
 * The results beside the board: what the index of difficulty is, a table of mean times for each way of pressing the
 * reader has used, and the running list of the latest presses with their time. Before the first press it says so.
 *
 * The specimen draws it next to the board.
 *
 * @param props - Every press of the run.
 * @returns The results section.
 *
 * @example
 * ```tsx
 * <Results presses={state.presses} />
 * ```
 */
export function Results({ presses }: ResultsProps): ReactElement {
  const usedKinds = INPUT_KINDS.filter((input) =>
    presses.some((press) => press.input === input),
  )
  const latest = presses.slice(-LIST_LENGTH).reverse()
  return (
    <section
      aria-labelledby="fitts-results-heading"
      className="flex flex-col gap-4"
    >
      <h2
        className="text-base font-semibold text-neutral-50"
        id="fitts-results-heading"
      >
        What your presses show
      </h2>
      <p className="text-sm text-neutral-300">
        The sources give the index of difficulty as ID = log₂(2D ÷ W) bits,
        where D is the distance to the target and W its width. The time to press
        grows with it. The times below include your reaction to seeing the
        target, the same for every target.
      </p>
      {usedKinds.length === 0 ? (
        <p
          className="rounded-lg border border-dashed border-white/20 px-3 py-4 text-sm text-neutral-300"
          data-fitts-empty=""
        >
          Nothing measured yet. Press Start, then press the target.
        </p>
      ) : (
        usedKinds.map((input) => (
          <KindTable input={input} key={input} presses={presses} />
        ))
      )}
      {latest.length === 0 ? null : (
        <div>
          <h3 className="mb-1 text-sm font-semibold text-neutral-50">
            Latest presses
          </h3>
          <ol className={PRESS_LIST_CLASS} data-fitts-list="" reversed>
            {latest.map((press) => (
              <li key={press.number}>
                {conditionLabel(press.condition)},{' '}
                {formatBits(difficultyOf(press.condition))},{' '}
                {INPUT_LABELS[press.input].toLowerCase()}:{' '}
                <strong className="font-semibold text-neutral-50">
                  {formatMilliseconds(press.timeMs)}
                </strong>
                {press.misses === 0
                  ? ''
                  : `, ${press.misses} miss${press.misses === 1 ? '' : 'es'}`}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  )
}
