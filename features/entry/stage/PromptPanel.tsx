import type { ReactElement } from 'react'

import { CopyControl } from '../copy/CopyControl.tsx'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'

/**
 * The first screen's right column: the copy control (the page's one white control, which copies the Prompt of the
 * variant on the stage and every check), the Prompt itself and the entry's checks, five at most with a link to the
 * rest. Every variant's Prompt and copy label are in the server's HTML; the page's CSS shows the one on the stage.
 * Without a shown variant it shows the entry's own Prompt.
 *
 * {@link EntryStage} renders it beside the stage, or alone when the entry shows no variant.
 *
 * @param props - The first screen's view, and the variant on the stage (`undefined` without one).
 * @returns The column.
 *
 * @example
 * ```tsx
 * <PromptPanel selected={selected} view={view} />
 * ```
 */
export function PromptPanel({
  view,
  selected,
}: {
  readonly view: FirstScreenView
  readonly selected: StageVariantView | undefined
}): ReactElement {
  return (
    <div
      className="first-screen-prompt"
      id={`${view.subjectId}-first-screen-prompt`}
      tabIndex={-1}
    >
      <CopyControl
        announcement={selected?.copiedAnnouncement ?? view.copiedAnnouncement}
        label={<CopyLabel view={view} />}
        subject={selected?.id}
        text={selected?.copyText ?? view.copyText}
        tone="primary"
      />
      <p className="first-screen-label">Prompt</p>
      {view.variants.length > 0 ? (
        view.variants.map((variant) => (
          <p
            className="entry-prompt first-screen-prompt-text"
            data-variant-part={variant.id}
            key={variant.id}
          >
            {variant.prompt}
          </p>
        ))
      ) : (
        <p className="entry-prompt first-screen-prompt-text">{view.prompt}</p>
      )}
      <p className="first-screen-label">
        Checks <span className="first-screen-count">{view.checkCount}</span>
      </p>
      <ul className="first-screen-checks">
        {view.checks.map((check) => (
          <li key={check}>{check}</li>
        ))}
      </ul>
      {view.moreChecks !== null && (
        <a className="first-screen-more" href={view.checksAddress}>
          {view.moreChecks}
        </a>
      )}
    </div>
  )
}

/**
 * The copy control's words: one label per variant (the page's CSS shows the one on the stage), or the entry's own
 * without a shown variant.
 *
 * @param props - The first screen's view.
 * @returns The label.
 */
function CopyLabel({ view }: { readonly view: FirstScreenView }): ReactElement {
  // Without a shown variant the control copies the entry's own Prompt
  if (view.variants.length === 0) {
    return <>{view.copyLabel}</>
  }
  return (
    <>
      {view.variants.map((variant) => (
        <span data-variant-part={variant.id} key={variant.id}>
          {variant.copyLabel}
        </span>
      ))}
    </>
  )
}
