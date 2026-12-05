import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  MODE_MINI_CARD_CLASS,
  MODE_MINI_OPTION_CLASS,
  MODE_MINI_PAGE_CLASS,
  MODE_PINNED_FOCUS_CLASS,
} from './class-names.ts'
import {
  THEME_TOKENS,
  contrastRatio,
  describeRatio,
  midFadeTokens,
} from './theme-model.ts'
import type { ThemeTokens } from './theme-model.ts'

/** How far along the fade the picture of the mid-fade is: halfway, where the two themes meet. */
const MID_FADE_SHARE = 0.5

/** The page halfway through a fade from dark to light. */
const MID_FADE = midFadeTokens('dark', 'light', MID_FADE_SHARE)

/** What {@link MiniPage} draws. */
interface MiniPageProps {
  /** The colours of the little page. */
  readonly tokens: ThemeTokens
  /** The words on its card. */
  readonly words: string
}

/**
 * A small picture of the docs page in some colours: a page, a card on it and one line on the card. It is a drawing, so it
 * holds nothing that takes focus.
 *
 * The key draws one for each look of the page.
 *
 * @param props - The colours and the words.
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <MiniPage tokens={THEME_TOKENS.dark} words="Auto, dark" />
 * ```
 */
function MiniPage({ tokens, words }: MiniPageProps): ReactElement {
  return (
    <span
      className={MODE_MINI_PAGE_CLASS}
      style={{ backgroundColor: tokens.page, borderColor: tokens.line }}
    >
      <span
        className={MODE_MINI_CARD_CLASS}
        style={{
          backgroundColor: tokens.surface,
          borderColor: tokens.line,
          color: tokens.text,
        }}
      >
        {words}
      </span>
    </span>
  )
}

/** What {@link MiniOption} draws. */
interface MiniOptionProps {
  /** Extra classes that hold the look on: a ring, a brighter or a darker pill. */
  readonly pinned: string
}

/**
 * One option of the switch held in a look, on the dark page: the pinned classes stand for the pointer, the keyboard or a
 * press, which a picture cannot have.
 *
 * @param props - The classes that pin the look.
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <MiniOption pinned="brightness-125" />
 * ```
 */
function MiniOption({ pinned }: MiniOptionProps): ReactElement {
  const tokens = THEME_TOKENS.dark
  return (
    <span
      className={`${MODE_MINI_OPTION_CLASS} ${pinned}`}
      style={{
        backgroundColor: tokens.text,
        color: tokens.surface,
        outlineColor: tokens.accent,
      }}
    >
      Dark
    </span>
  )
}

/** The states of the dark mode specimen, named. The page above is the real thing; here each look is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'auto-dark',
    name: 'Auto, system dark',
    description:
      'The first visit: no choice is made, so the page follows the system, which is dark.',
    sample: <MiniPage tokens={THEME_TOKENS.dark} words="Auto: dark" />,
  },
  {
    id: 'auto-light',
    name: 'Auto, system light',
    description:
      'The same choice on a light system: the page is light, and nobody had to press anything.',
    sample: <MiniPage tokens={THEME_TOKENS.light} words="Auto: light" />,
  },
  {
    id: 'light',
    name: 'Light chosen',
    description:
      'The reader pressed Light: the page stays light even when the system is dark.',
    sample: <MiniPage tokens={THEME_TOKENS.light} words="Light chosen" />,
  },
  {
    id: 'dark',
    name: 'Dark chosen',
    description:
      'The reader pressed Dark: the page stays dark even when the system is light.',
    sample: <MiniPage tokens={THEME_TOKENS.dark} words="Dark chosen" />,
  },
  {
    id: 'mid-fade',
    name: 'Halfway through the fade',
    description: `Every surface and text crosses over at once, so for a moment the text reads at only ${describeRatio(contrastRatio(MID_FADE.text, MID_FADE.surface))} on its card. That is why the fade is a quarter of a second and no longer.`,
    sample: <MiniPage tokens={MID_FADE} words="Mid-fade" />,
  },
  {
    id: 'option-hover',
    name: 'Option, hover',
    description:
      'The pointer is over an option: it brightens a little. A touch screen has no hover.',
    sample: <MiniOption pinned="brightness-125" />,
  },
  {
    id: 'option-focus',
    name: 'Option, focus',
    description:
      'The keyboard is on the switch: a ring in the page accent stands off the option. The arrow keys move between options.',
    sample: <MiniOption pinned={MODE_PINNED_FOCUS_CLASS} />,
  },
  {
    id: 'option-press',
    name: 'Option, press',
    description:
      'A mouse button or a finger is down on an option: it turns darker while it is held.',
    sample: <MiniOption pinned="brightness-[0.82]" />,
  },
]

/**
 * The key of the dark mode specimen's states: a list with a held picture of each look beside its name and a sentence. The
 * page above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised. The specimen draws it under the root's rule.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <DarkModeKey />
 * ```
 */
export const DarkModeKey = memo(function DarkModeKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the page and of the switch, held still and named. Press an option above to see the page cross-fade."
      states={NAMED_STATES}
    />
  )
})
