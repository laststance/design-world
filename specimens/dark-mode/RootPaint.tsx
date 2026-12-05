import type { ReactElement } from 'react'

import {
  MODE_PULL_FRAME_CLASS,
  MODE_PULL_ROW_CLASS,
  MODE_PULL_STRIP_CLASS,
  MODE_ROOT_PANEL_CLASS,
  MODE_RULE_CLASS,
  MODE_RULE_LINE_CLASS,
} from './class-names.ts'
import { THEME_TOKENS, rootRuleLines } from './theme-model.ts'
import type { ResolvedTheme } from './theme-model.ts'

/** What {@link PullPicture} draws. */
interface PullPictureProps {
  /** The theme the page is in. */
  readonly theme: ResolvedTheme
  /** Whether the root element is painted with the theme's page colour. */
  readonly isRootPainted: boolean
  /** The words under the picture. */
  readonly caption: string
}

/**
 * A small phone held with its page pulled down past the top edge: the strip that shows there is the root element's colour.
 * Painted, the strip is the page's own colour and the pull shows nothing new; unpainted, it is the other theme's page
 * colour, which is the fault of a root that kept its first colour.
 *
 * The panel of the root's rule draws two, side by side.
 *
 * @param props - The theme, whether the root is painted and the caption.
 * @returns The picture with its caption.
 *
 * @example
 * ```tsx
 * <PullPicture caption="Painted" isRootPainted theme="dark" />
 * ```
 */
function PullPicture({
  theme,
  isRootPainted,
  caption,
}: PullPictureProps): ReactElement {
  const pageColour = THEME_TOKENS[theme].page
  const otherColour = THEME_TOKENS[theme === 'dark' ? 'light' : 'dark'].page
  return (
    <figure className="m-0 flex w-28 flex-col gap-1">
      <span aria-hidden="true" className={MODE_PULL_FRAME_CLASS}>
        <span
          className={MODE_PULL_STRIP_CLASS}
          style={{ backgroundColor: isRootPainted ? pageColour : otherColour }}
        />
        <span
          className="block flex-1"
          style={{ backgroundColor: pageColour }}
        />
      </span>
      <figcaption className="text-xs text-neutral-300">{caption}</figcaption>
    </figure>
  )
}

/** What {@link RootPaint} draws. */
interface RootPaintProps {
  /** The theme the page is in. */
  readonly theme: ResolvedTheme
}

/**
 * The panel of the root's rule: the lines of CSS that paint the root element with the theme's page colour, and two small
 * pictures of a pull past the top edge, one of a root left unpainted and one of a painted root. The lines change with the
 * theme.
 *
 * The specimen draws it under the previewed page.
 *
 * @param props - The theme the page is in.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <RootPaint theme="dark" />
 * ```
 */
export function RootPaint({ theme }: RootPaintProps): ReactElement {
  return (
    <section
      aria-labelledby="root-paint-heading"
      className={MODE_ROOT_PANEL_CLASS}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <h2
          className="text-base font-semibold text-neutral-50"
          id="root-paint-heading"
        >
          Paint the root
        </h2>
        <p className="max-w-[17rem] text-sm text-neutral-300">
          A pull past the top edge shows the root element, so it takes the
          theme's page colour too.
        </p>
        <code className={MODE_RULE_CLASS} data-root-rule="">
          {rootRuleLines(theme).map((line) => (
            <span className={MODE_RULE_LINE_CLASS} key={line}>
              {line}
            </span>
          ))}
        </code>
      </div>
      <div className={MODE_PULL_ROW_CLASS}>
        <PullPicture
          caption="Root left as it was: the other theme shows"
          isRootPainted={false}
          theme={theme}
        />
        <PullPicture
          caption="Root painted: the pull shows the theme"
          isRootPainted
          theme={theme}
        />
      </div>
    </section>
  )
}
