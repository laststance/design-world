import { expect, test } from 'vitest'

import {
  THEME_TOKENS,
  contrastRatio,
  describeRatio,
  describeTheme,
  initialThemeState,
  midFadeTokens,
  mixColours,
  resolveTheme,
  rootRuleLines,
  themeReducer,
} from './theme-model.ts'

test('starts on Auto with a dark system, so that the still is the same on every machine', () => {
  // Arrange (nothing to build: the model gives its own first state)
  // Act
  const state = initialThemeState()

  // Assert
  expect(state).toEqual({ choice: 'auto', isSystemDark: true })
})

test('Auto follows the system: a dark system gives a dark page and a light system a light one', () => {
  // Arrange
  const darkSystem = { choice: 'auto', isSystemDark: true } as const
  const lightSystem = { choice: 'auto', isSystemDark: false } as const

  // Act
  const withDarkSystem = resolveTheme(darkSystem)
  const withLightSystem = resolveTheme(lightSystem)

  // Assert
  expect(withDarkSystem).toBe('dark')
  expect(withLightSystem).toBe('light')
})

test('a chosen theme beats the system, so that a reader can keep the page light on a dark system', () => {
  // Arrange
  const state = { choice: 'light', isSystemDark: true } as const

  // Act
  const theme = resolveTheme(state)

  // Assert
  expect(theme).toBe('light')
})

test('choosing an option keeps what the system says, and flipping the system keeps the choice', () => {
  // Arrange
  const first = initialThemeState()

  // Act
  const chosen = themeReducer(first, { type: 'choose', choice: 'dark' })
  const flipped = themeReducer(chosen, { type: 'system', isDark: false })

  // Assert
  expect(chosen).toEqual({ choice: 'dark', isSystemDark: true })
  expect(flipped).toEqual({ choice: 'dark', isSystemDark: false })
})

test('says what Auto follows and that a chosen theme ignores the system', () => {
  // Arrange
  const auto = { choice: 'auto', isSystemDark: false } as const
  const dark = { choice: 'dark', isSystemDark: false } as const

  // Act
  const autoSentence = describeTheme(auto)
  const darkSentence = describeTheme(dark)

  // Assert
  expect(autoSentence).toBe(
    'Auto follows the system setting, which is light: the page is light.',
  )
  expect(darkSentence).toBe(
    'Dark is chosen: the page is dark, whatever the system says.',
  )
})

test('paints the root with the page colour of the theme, so that an overscroll shows the theme', () => {
  // Arrange (the theme names the colours: the page's own)
  // Act
  const lines = rootRuleLines('dark')

  // Assert
  expect(lines).toEqual([
    ':root[data-theme="dark"] {',
    'color-scheme: dark;',
    'background: #0d0d12;',
    'color: #ececf2;',
    '}',
  ])
})

test('mixes two colours halfway, as a cross-fade does', () => {
  // Arrange
  const black = '#000000'
  const white = '#ffffff'

  // Act
  const halfway = mixColours(black, white, 0.5)

  // Assert
  expect(halfway).toBe('#808080')
})

test('halfway through the fade the text reads at only 1.1 to 1 on its surface, so the fade has to be short', () => {
  // Arrange
  const halfway = midFadeTokens('dark', 'light', 0.5)

  // Act
  const ratio = contrastRatio(halfway.text, halfway.surface)

  // Assert
  expect(halfway.page).toBe('#818080')
  expect(describeRatio(ratio)).toBe('1.1 to 1')
})

test('every text colour of both themes reads at 7 to 1 or better on its surface, so that neither theme leans on the fade', () => {
  // Arrange
  const themes = [THEME_TOKENS.light, THEME_TOKENS.dark]

  // Act
  const lowest = Math.min(
    ...themes.flatMap((tokens) => [
      contrastRatio(tokens.text, tokens.surface),
      contrastRatio(tokens.muted, tokens.surface),
      contrastRatio(tokens.accent, tokens.surface),
    ]),
  )

  // Assert
  expect(lowest).toBeGreaterThan(7)
})

test('writes 21 to 1 for black on white and one decimal for any ratio', () => {
  // Arrange
  const black = '#000000'
  const white = '#ffffff'

  // Act
  const ratio = contrastRatio(black, white)

  // Assert
  expect(ratio).toBe(21)
  expect(describeRatio(7.7188)).toBe('7.7 to 1')
})
