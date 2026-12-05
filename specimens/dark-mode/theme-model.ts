/** What the reader chose with the three-way switch: follow the system, or one of the two themes. */
export type ThemeChoice = 'auto' | 'light' | 'dark'

/** The theme the page is drawn in. */
export type ResolvedTheme = 'light' | 'dark'

/** One option of the switch: its id and the word on it. */
interface ThemeOption {
  readonly id: ThemeChoice
  readonly label: string
}

/** The options of the switch, in the order they stand. */
export const THEME_OPTIONS: readonly ThemeOption[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
]

/** The colours a theme gives the page, each as a six-digit hex value. */
export interface ThemeTokens {
  /** The ground of the page, which the root element is painted with too. */
  readonly page: string
  /** A card or a panel on the page. */
  readonly surface: string
  /** The text to read. */
  readonly text: string
  /** The quieter text: hints and captions. */
  readonly muted: string
  /** A hairline. */
  readonly line: string
  /** A link or a mark of the current choice. */
  readonly accent: string
}

/** The two sets of colours: every one of them reads at 7 to 1 or better on its own surface. */
export const THEME_TOKENS: Readonly<Record<ResolvedTheme, ThemeTokens>> = {
  light: {
    page: '#f4f3ee',
    surface: '#ffffff',
    text: '#1b1b1f',
    muted: '#52525c',
    line: '#d9d7cf',
    accent: '#3a3ad6',
  },
  dark: {
    page: '#0d0d12',
    surface: '#17171f',
    text: '#ececf2',
    muted: '#a3a3b2',
    line: '#2c2c38',
    accent: '#9a9aff',
  },
}

/** What the specimen knows: the switch's choice and what the (simulated) system setting says. */
interface ThemeState {
  /** The option the reader chose. */
  readonly choice: ThemeChoice
  /** Whether the system setting is dark. A specimen cannot change the real one, so the reader flips this stand-in. */
  readonly isSystemDark: boolean
}

/** What happens to the theme. */
type ThemeAction =
  | { readonly type: 'choose'; readonly choice: ThemeChoice }
  | { readonly type: 'system'; readonly isDark: boolean }

/**
 * Makes the state the specimen first appears in: Auto, with a dark system. A fixed starting point keeps the still the same
 * on every machine, whatever the machine's own setting is.
 *
 * The specimen calls it once, as the reducer's starting state.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialThemeState() // => { choice: 'auto', isSystemDark: true }
 * ```
 */
export function initialThemeState(): ThemeState {
  return { choice: 'auto', isSystemDark: true }
}

/**
 * The rules of the specimen: a press on an option sets the choice, and the stand-in switch sets what the system says.
 *
 * The specimen runs it with `useReducer`.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * themeReducer(initialThemeState(), { type: 'choose', choice: 'light' }).choice // => 'light'
 * ```
 */
export function themeReducer(
  state: ThemeState,
  action: ThemeAction,
): ThemeState {
  // Each action sets its own part of the state
  switch (action.type) {
    case 'choose':
      return { ...state, choice: action.choice }
    case 'system':
      return { ...state, isSystemDark: action.isDark }
  }
}

/**
 * Works out which theme the page is drawn in: a chosen theme is that theme, and Auto is what the system says.
 *
 * The specimen calls it each time the state changes.
 *
 * @param state - The switch's choice and the system setting.
 * @returns `light` or `dark`.
 *
 * @example
 * ```ts
 * resolveTheme({ choice: 'auto', isSystemDark: true }) // => 'dark'
 * resolveTheme({ choice: 'light', isSystemDark: true }) // => 'light'
 * ```
 */
export function resolveTheme(state: ThemeState): ResolvedTheme {
  // A chosen theme beats the system
  if (state.choice !== 'auto') {
    return state.choice
  }
  return state.isSystemDark ? 'dark' : 'light'
}

/**
 * Says in one sentence what the page is following and what it shows, for the live region under the switch.
 *
 * @param state - The switch's choice and the system setting.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * describeTheme({ choice: 'auto', isSystemDark: false })
 * // => 'Auto follows the system setting, which is light: the page is light.'
 * describeTheme({ choice: 'dark', isSystemDark: false })
 * // => 'Dark is chosen: the page is dark, whatever the system says.'
 * ```
 */
export function describeTheme(state: ThemeState): string {
  const theme = resolveTheme(state)
  // Auto says what it follows; a chosen theme says it ignores the system
  if (state.choice === 'auto') {
    return `Auto follows the system setting, which is ${state.isSystemDark ? 'dark' : 'light'}: the page is ${theme}.`
  }
  return `${state.choice === 'dark' ? 'Dark' : 'Light'} is chosen: the page is ${theme}, whatever the system says.`
}

/**
 * Writes the rule that paints the root element in a theme, as lines of CSS. The root is painted with the page colour so that
 * a pull past the top or the bottom of the page (an overscroll) shows the theme and never the other one.
 *
 * The specimen shows the lines of the theme the page is in.
 *
 * @param theme - The theme.
 * @returns The lines, the first one opening the rule and the last one closing it.
 *
 * @example
 * ```ts
 * rootRuleLines('dark')[1] // => 'color-scheme: dark;'
 * ```
 */
export function rootRuleLines(theme: ResolvedTheme): readonly string[] {
  const tokens = THEME_TOKENS[theme]
  return [
    `:root[data-theme="${theme}"] {`,
    `color-scheme: ${theme};`,
    `background: ${tokens.page};`,
    `color: ${tokens.text};`,
    '}',
  ]
}

/** The red, green and blue of a colour, each from 0 to 255. */
type Channels = readonly [number, number, number]

/**
 * Reads the channels of a six-digit hex colour.
 *
 * @param hex - A colour such as `#17171f`.
 * @returns Its red, green and blue.
 */
function channelsOf(hex: string): Channels {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ]
}

/**
 * Mixes two colours, as a cross-fade does halfway through.
 *
 * @param from - The colour the fade leaves, as a six-digit hex value.
 * @param to - The colour the fade arrives at.
 * @param share - How far along the fade is, from 0 (all of `from`) to 1 (all of `to`).
 * @returns The mix as a six-digit hex value.
 *
 * @example
 * ```ts
 * mixColours('#000000', '#ffffff', 0.5) // => '#808080'
 * ```
 */
export function mixColours(from: string, to: string, share: number): string {
  const fromChannels = channelsOf(from)
  const toChannels = channelsOf(to)
  const mixed = fromChannels.map((channel, index) =>
    Math.round(channel + ((toChannels[index] ?? channel) - channel) * share)
      .toString(16)
      .padStart(2, '0'),
  )
  return `#${mixed.join('')}`
}

/**
 * Mixes every colour of one theme with the same colour of another: the page as it stands halfway through a cross-fade.
 *
 * @param from - The theme the fade leaves.
 * @param to - The theme it arrives at.
 * @param share - How far along the fade is, from 0 to 1.
 * @returns The mixed tokens.
 *
 * @example
 * ```ts
 * midFadeTokens('dark', 'light', 0.5).page // => '#7a7a7d'
 * ```
 */
export function midFadeTokens(
  from: ResolvedTheme,
  to: ResolvedTheme,
  share: number,
): ThemeTokens {
  const fromTokens = THEME_TOKENS[from]
  const toTokens = THEME_TOKENS[to]
  return {
    page: mixColours(fromTokens.page, toTokens.page, share),
    surface: mixColours(fromTokens.surface, toTokens.surface, share),
    text: mixColours(fromTokens.text, toTokens.text, share),
    muted: mixColours(fromTokens.muted, toTokens.muted, share),
    line: mixColours(fromTokens.line, toTokens.line, share),
    accent: mixColours(fromTokens.accent, toTokens.accent, share),
  }
}

/**
 * Works out the relative luminance of a colour, as WCAG 2 defines it.
 *
 * @param hex - A six-digit hex colour.
 * @returns A number from 0 (black) to 1 (white).
 */
function luminanceOf(hex: string): number {
  const [red, green, blue] = channelsOf(hex).map((channel) => {
    const share = channel / 255
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0)
}

/**
 * Works out the contrast ratio of two colours, as WCAG 2 defines it: 1 for two equal colours, 21 for black on white.
 *
 * The specimen calls it to say how well the text reads halfway through the fade.
 *
 * @param foreground - A six-digit hex colour.
 * @param background - A six-digit hex colour.
 * @returns The ratio, from 1 to 21.
 *
 * @example
 * ```ts
 * contrastRatio('#000000', '#ffffff') // => 21
 * ```
 */
export function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = luminanceOf(foreground)
  const backgroundLuminance = luminanceOf(background)
  const lighter = Math.max(foregroundLuminance, backgroundLuminance)
  const darker = Math.min(foregroundLuminance, backgroundLuminance)
  return (lighter + 0.05) / (darker + 0.05)
}

/**
 * Writes a contrast ratio the way the page says it: one decimal, then "to 1".
 *
 * @param ratio - A contrast ratio.
 * @returns The words, such as `1.1 to 1`.
 *
 * @example
 * ```ts
 * describeRatio(7.7188) // => '7.7 to 1'
 * ```
 */
export function describeRatio(ratio: number): string {
  return `${ratio.toFixed(1)} to 1`
}
