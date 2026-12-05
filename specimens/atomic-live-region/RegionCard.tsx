import type { ReactElement } from 'react'

import type { AtomicMode, Fragment } from './atomic-model.ts'
import {
  CARD_CLASS,
  NOTE_CLASS,
  PART_CLASS,
  REGION_CLASS,
  SETTING_CLASS,
  SPOKEN_CLASS,
  SPOKEN_LIST_CLASS,
  VALUE_CLASS,
} from './class-names.ts'

/** What {@link RegionCard} draws. */
interface RegionCardProps {
  /** Whether the live region is atomic: the setting this card shows. */
  readonly mode: AtomicMode
  /** The name of the region, which names it for assistive technology. */
  readonly name: string
  /** The parts of the region. */
  readonly fragments: readonly Fragment[]
  /** What a screen reader said about this region, newest first. */
  readonly spoken: readonly string[]
  /** The sentence under the card: what the setting does. */
  readonly note: string
}

/**
 * One of the two cards: the name of its setting, a real polite live region that holds the parts, a strip that says what
 * a screen reader reads when a part changes, and a sentence about the setting. The live region carries `aria-atomic`
 * as written, so a real screen reader behaves as the strip says.
 *
 * The component renders two, one for each setting.
 *
 * @param props - The setting, the region's name, its parts, what was said and the sentence.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <RegionCard fragments={parts} mode="atomic" name="Departures" note="Reads it all." spoken={[]} />
 * ```
 */
export function RegionCard({
  mode,
  name,
  fragments,
  spoken,
  note,
}: RegionCardProps): ReactElement {
  const isAtomic = mode === 'atomic'
  return (
    <div className={CARD_CLASS} data-atomic={isAtomic ? 'true' : 'false'}>
      <p className={SETTING_CLASS}>
        aria-atomic=&quot;{String(isAtomic)}&quot;
      </p>
      <div
        aria-atomic={isAtomic}
        aria-label={name}
        aria-live="polite"
        className={REGION_CLASS}
        role="group"
      >
        {fragments.map((fragment, index) => (
          <p className={PART_CLASS} key={`${fragment.label}-${String(index)}`}>
            {fragment.label === '' ? null : <span>{fragment.label}</span>}
            <span className={VALUE_CLASS}>{fragment.value}</span>
          </p>
        ))}
      </div>
      <div className={SPOKEN_CLASS} data-spoken={mode}>
        <p className="mb-1 text-xs font-semibold text-sky-200">
          A screen reader says
        </p>
        {spoken.length === 0 ? (
          <p className="text-neutral-300">Nothing yet. Change a part above.</p>
        ) : (
          <ol className={SPOKEN_LIST_CLASS} reversed>
            {spoken.map((line, index) => (
              <li key={`${line}-${String(spoken.length - index)}`}>{line}</li>
            ))}
          </ol>
        )}
      </div>
      <p className={NOTE_CLASS}>{note}</p>
    </div>
  )
}
