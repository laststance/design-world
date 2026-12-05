import type { ReactElement } from 'react'

/** One named state of a specimen: its name, one sentence about it and a pinned sample of it. */
export interface NamedState {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly sample: ReactElement
}

/** What {@link StateKeySection} draws. */
interface StateKeySectionProps {
  /** The sentence under the heading: what the key is and where to see each state as it happens. */
  readonly intro: string
  /** The states, in the order the key lists them. */
  readonly states: readonly NamedState[]
  /** The classes of the list that holds the states. */
  readonly listClass: string
  /** The classes of one state's box. */
  readonly itemClass: string
  /** The classes of the box round a sample, when the specimen frames its samples. */
  readonly sampleClass?: string
}

/**
 * The key of a specimen's states: a heading, one sentence, and a list with a pinned sample of each state beside its name
 * and a sentence. The specimen above it is the real thing; this is the page naming what each look is. Samples are hidden
 * from assistive technology, which reads the name and the sentence beside each.
 *
 * The state keys of the Kanban board and the data table draw it, each with its own classes and its own samples.
 *
 * @param props - The intro, the states and the classes of the list, its boxes and its sample frames.
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKeySection intro="Every state, held still." itemClass="p-3" listClass="grid" states={[]} />
 * ```
 */
export function StateKeySection({
  intro,
  states,
  listClass,
  itemClass,
  sampleClass,
}: StateKeySectionProps): ReactElement {
  return (
    <section aria-labelledby="states-heading">
      <h2
        className="text-base font-semibold text-neutral-50"
        id="states-heading"
      >
        States
      </h2>
      <p className="mt-1 mb-3 text-sm text-neutral-300">{intro}</p>
      <ul className={listClass}>
        {states.map((state) => (
          <li className={itemClass} key={state.id}>
            <div aria-hidden="true" className={sampleClass}>
              {state.sample}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-neutral-50">
                {state.name}
              </h3>
              <p className="mt-1 text-sm text-neutral-300">
                {state.description}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
