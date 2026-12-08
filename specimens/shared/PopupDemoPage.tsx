import type { ReactElement, ReactNode } from 'react'

import { StateKeyList } from './StateKeyList.tsx'
import type { NamedState } from './StateKeyList.tsx'

/** What {@link PopupDemoPage} lays out. */
interface PopupDemoPageProps {
  /** The page's one `<h1>`: what the pretend screen is for. */
  readonly title: string
  /** One sentence under the title that says what to try and that nothing real happens. */
  readonly lead: string
  /** The sentence under the States heading, which says what the key is of and where the live thing is. */
  readonly statesIntro: string
  /** The states of the thing, each named and pinned in the key under the live part. */
  readonly states: readonly NamedState[]
  /** The live part: the real controls, and the status line that says what they did. */
  readonly children: ReactNode
  /** Whether the header restates the entry's own name and is hidden while the stage frames the page. */
  readonly hideHeadWhenFramed?: boolean
}

/**
 * The page the popup specimens of this batch (tooltip, dropdown menu, pull-down button, account menu, chip) share:
 * a title, a sentence, a panel with the live controls, and under it the key that names each state of the thing.
 * It stands inside the fake application's main area ({@link AppScreen}), which scrolls, so a popup that opens near an
 * edge of it can flip, as it would on a site.
 *
 * Each of those specimens renders it once, around its own controls.
 *
 * @param props - The title, the lead sentence, the states and the live controls.
 * @returns The page's content, for the main area of the screen.
 *
 * @example
 * ```tsx
 * <PopupDemoPage lead="Try it." states={NAMED_STATES} statesIntro="Held still." title="Toolbar">
 *   <button type="button">Bold</button>
 * </PopupDemoPage>
 * ```
 */
export function PopupDemoPage({
  title,
  lead,
  statesIntro,
  states,
  children,
  hideHeadWhenFramed = false,
}: PopupDemoPageProps): ReactElement {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 md:px-8">
      <header
        className="flex flex-col gap-1"
        data-specimen-head={hideHeadWhenFramed ? '' : undefined}
      >
        <h1 className="text-xl font-semibold text-neutral-50">{title}</h1>
        <p data-specimen-intro className="text-sm text-neutral-300">
          {lead}
        </p>
      </header>
      <section
        aria-label="Try it"
        className="flex flex-col gap-4 rounded-xl border border-white/10 bg-neutral-900/50 p-4"
      >
        {children}
      </section>
      <StateKeyList intro={statesIntro} states={states} />
    </div>
  )
}
