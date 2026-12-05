import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  MODE_PAGE_CLASS,
  MODE_SYSTEM_BOX_CLASS,
  MODE_SYSTEM_ROW_CLASS,
} from './class-names.ts'
import { DarkModeKey } from './DarkModeKey.tsx'
import { RootPaint } from './RootPaint.tsx'
import {
  describeTheme,
  initialThemeState,
  resolveTheme,
  themeReducer,
} from './theme-model.ts'
import { ThemePreview } from './ThemePreview.tsx'

/**
 * Dark mode, auto, light and dark: a made-up docs page with a three-way switch (Auto, Light, Dark). Auto follows the
 * system setting, a chosen theme beats it, and every surface of the page cross-fades to the other theme over a quarter of
 * a second where motion is welcome. A specimen cannot change the real system setting, so a check box stands in for it. Under
 * the page the rule that paints the root element in the theme's page colour is written out, with two small pictures of a
 * pull past the top edge, with and without it. A key names every look.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `dark-mode--auto-light-dark-switch`.
 * The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its page, its switch, its root rule and its key.
 *
 * @example
 * ```tsx
 * <AutoLightDark />
 * ```
 */
export default function AutoLightDark(): ReactElement {
  const [state, dispatch] = useReducer(
    themeReducer,
    undefined,
    initialThemeState,
  )
  const theme = resolveTheme(state)

  return (
    <AppScreen>
      <div className={MODE_PAGE_CLASS}>
        <h1 className="text-sm font-semibold text-neutral-200">
          Theme of a docs page
        </h1>
        <ThemePreview
          choice={state.choice}
          onChoose={(choice) => {
            dispatch({ type: 'choose', choice })
          }}
          theme={theme}
        />
        <p className="text-sm text-neutral-100" role="status">
          {describeTheme(state)}
        </p>
        <label className={MODE_SYSTEM_ROW_CLASS}>
          <input
            checked={state.isSystemDark}
            className={MODE_SYSTEM_BOX_CLASS}
            onChange={(event) => {
              dispatch({ type: 'system', isDark: event.target.checked })
            }}
            type="checkbox"
          />
          Pretend the system setting is dark
        </label>
        <RootPaint theme={theme} />
        <DarkModeKey />
      </div>
    </AppScreen>
  )
}
