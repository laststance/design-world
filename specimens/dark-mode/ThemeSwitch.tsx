import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import type { ReactElement } from 'react'

import { MODE_OPTION_CLASS, MODE_SWITCH_CLASS } from './class-names.ts'
import { THEME_OPTIONS } from './theme-model.ts'
import type { ThemeChoice, ThemeTokens } from './theme-model.ts'

/** What {@link ThemeSwitch} draws. */
interface ThemeSwitchProps {
  /** The option that is on. */
  readonly choice: ThemeChoice
  /** The colours of the theme the page is in: the switch is part of the page and takes them too. */
  readonly tokens: ThemeTokens
  /** What happens when the reader picks another option. */
  readonly onChoose: (choice: ThemeChoice) => void
}

/**
 * The three-way switch of the previewed page: Auto, Light and Dark as one pill of radio buttons, each 44 px tall. The one
 * that is on is drawn in the page's text colour on its surface colour, so the choice shows by more than hue. It is a
 * Base UI radio group, so a Tab stops once on it and the arrow keys move between the options.
 *
 * The previewed page draws it in its header.
 *
 * @param props - The option that is on, the page's colours and the change handler.
 * @returns The switch.
 *
 * @example
 * ```tsx
 * <ThemeSwitch choice="auto" onChoose={choose} tokens={THEME_TOKENS.dark} />
 * ```
 */
export function ThemeSwitch({
  choice,
  tokens,
  onChoose,
}: ThemeSwitchProps): ReactElement {
  return (
    <RadioGroup
      aria-label="Colour theme"
      className={MODE_SWITCH_CLASS}
      onValueChange={(value) => {
        // The group hands back the value of the option the reader picked, which is one of ours
        const picked = THEME_OPTIONS.find((option) => option.id === value)
        // A value that is none of the options changes nothing
        if (picked !== undefined) {
          onChoose(picked.id)
        }
      }}
      style={{ backgroundColor: tokens.page, borderColor: tokens.line }}
      value={choice}
    >
      {THEME_OPTIONS.map((option) => {
        const isOn = option.id === choice
        return (
          <Radio.Root
            className={MODE_OPTION_CLASS}
            data-specimen-start={isOn ? '' : undefined}
            key={option.id}
            style={{
              backgroundColor: isOn ? tokens.text : 'transparent',
              color: isOn ? tokens.surface : tokens.muted,
              outlineColor: tokens.accent,
            }}
            value={option.id}
          >
            <span>{option.label}</span>
          </Radio.Root>
        )
      })}
    </RadioGroup>
  )
}
