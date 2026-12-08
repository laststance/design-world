import type { ReactElement, ReactNode } from 'react'

/** What {@link PickerPage} lays out. */
interface PickerPageProps {
  /** The page's one `h1`: what the specimen shows. */
  readonly title: string
  /** The sentence under the title: what to try and with which input. */
  readonly lead: string
  /** The live part, then the key of named states. */
  readonly children: ReactNode
  /** Whether the page must reserve room at its end for a bar that floats over it; not by default. */
  readonly hasFloatingBar?: boolean
  /** Whether the header restates the entry's own name and is hidden while the stage frames the page. */
  readonly hideHeadWhenFramed?: boolean
}

/**
 * The page the picker specimens run in (cascader, drill-down menu, clock dial, bulk action bar): a column with a
 * title, one sentence, the live part and the key of named states. It fills the specimen's window and scrolls with the
 * document, so that a phone's window keeps every control at its full size.
 *
 * Each of those specimens renders it once, around its live part and its state key.
 *
 * @param props - The title, the sentence, the content and whether the end of the page keeps room for a floating bar.
 * @returns The page.
 *
 * @example
 * ```tsx
 * <PickerPage lead="Choose a place." title="Delivery area"><Field /></PickerPage>
 * ```
 */
export function PickerPage({
  title,
  lead,
  children,
  hasFloatingBar = false,
  hideHeadWhenFramed = false,
}: PickerPageProps): ReactElement {
  return (
    <div
      className={`mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-6 text-neutral-100 md:px-6 ${hasFloatingBar ? 'pb-44' : 'pb-8'}`}
    >
      <header
        className="flex flex-col gap-2"
        data-specimen-head={hideHeadWhenFramed ? '' : undefined}
      >
        <h1 className="text-xl font-semibold text-neutral-50">{title}</h1>
        <p
          data-specimen-intro
          className="max-w-[38rem] text-base text-neutral-300"
        >
          {lead}
        </p>
      </header>
      {children}
    </div>
  )
}
