import type { ReactElement } from 'react'

import {
  MODE_BODY_CLASS,
  MODE_CARD_CLASS,
  MODE_CODE_CLASS,
  MODE_HEADER_CLASS,
  MODE_PREVIEW_CLASS,
} from './class-names.ts'
import { THEME_TOKENS } from './theme-model.ts'
import type { ResolvedTheme, ThemeChoice } from './theme-model.ts'
import { ThemeSwitch } from './ThemeSwitch.tsx'

/** What {@link ThemePreview} draws. */
interface ThemePreviewProps {
  /** The theme the page is drawn in. */
  readonly theme: ResolvedTheme
  /** The option of the switch that is on. */
  readonly choice: ThemeChoice
  /** What happens when the reader picks another option. */
  readonly onChoose: (choice: ThemeChoice) => void
}

/**
 * A made-up docs page in the theme the reader's choice gives: a header with the three-way switch, an article with two lines
 * of code, and a note. Every surface, text and hairline takes its colour from the theme's tokens, and each fades to the
 * other theme's over a quarter of a second where motion is welcome, so that a switch is a short fade and never a flash.
 *
 * The specimen draws it first, since it is the thing that changes.
 *
 * @param props - The theme, the choice and the change handler.
 * @returns The page.
 *
 * @example
 * ```tsx
 * <ThemePreview choice="auto" onChoose={choose} theme="dark" />
 * ```
 */
export function ThemePreview({
  theme,
  choice,
  onChoose,
}: ThemePreviewProps): ReactElement {
  const tokens = THEME_TOKENS[theme]
  return (
    <section
      aria-label="Preview of a docs page"
      className={MODE_PREVIEW_CLASS}
      data-mode-preview=""
      data-mode-theme={theme}
      style={{
        backgroundColor: tokens.page,
        borderColor: tokens.line,
        color: tokens.text,
      }}
    >
      <header
        className={MODE_HEADER_CLASS}
        style={{ borderColor: tokens.line }}
      >
        <p className="text-base font-semibold">Bramblepip docs</p>
        <ThemeSwitch choice={choice} onChoose={onChoose} tokens={tokens} />
      </header>
      <div className={MODE_BODY_CLASS}>
        <article
          className={MODE_CARD_CLASS}
          style={{ backgroundColor: tokens.surface, borderColor: tokens.line }}
        >
          <h2 className="text-lg font-semibold">Keeping a list fresh</h2>
          <p className="mt-2 text-base" style={{ color: tokens.muted }}>
            A list that is read again when the window comes back to the front
            never shows stale rows.
          </p>
          <code
            className={MODE_CODE_CLASS}
            style={{ borderColor: tokens.line, color: tokens.accent }}
          >
            <span className="whitespace-nowrap">const rows = useRows(id)</span>
            <span className="whitespace-nowrap">rows.refresh()</span>
          </code>
        </article>
        <aside
          className={MODE_CARD_CLASS}
          style={{ backgroundColor: tokens.surface, borderColor: tokens.line }}
        >
          <p className="text-sm font-semibold">Note</p>
          <p className="mt-1 text-sm" style={{ color: tokens.muted }}>
            Refreshing is quiet: the old rows stay until the new ones arrive.
          </p>
        </aside>
      </div>
    </section>
  )
}
