import type { ReactElement } from 'react'

/** What {@link SpecimenHeader} draws. */
interface SpecimenHeaderProps {
  /** The specimen's entry name, as its one `<h1>`. */
  readonly title: string
  /** The sentence under the title that explains what to try. */
  readonly lead: string
}

/**
 * The entry-title header of a React specimen: an `<h1>` and its `data-specimen-intro` lead, marked
 * `data-specimen-head` so the stage hides it when framed while the standalone page keeps it.
 *
 * React specimens whose title is the entry's own name render it at the top of their page.
 *
 * @param props - The heading and the lead sentence.
 * @returns The header element.
 *
 * @example
 * ```tsx
 * <SpecimenHeader lead="Press Start to begin." title="Fitts's law" />
 * ```
 */
export function SpecimenHeader({
  title,
  lead,
}: SpecimenHeaderProps): ReactElement {
  return (
    <header className="flex flex-col gap-1" data-specimen-head="">
      <h1 className="text-xl font-semibold text-neutral-50">{title}</h1>
      <p data-specimen-intro className="text-sm text-neutral-300">
        {lead}
      </p>
    </header>
  )
}
