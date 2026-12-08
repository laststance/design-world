import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  EYEBROW_CLASS,
  PAGE_COLUMN_CLASS,
} from '../shared/transport-class-names.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { KeyPad } from './KeyPad.tsx'
import { KeyStrip } from './KeyStrip.tsx'
import { MenuWindow } from './MenuWindow.tsx'
import { initialMnemonicState, mnemonicReducer } from './mnemonic-model.ts'
import { StateKey } from './StateKey.tsx'
import { useMnemonicKeys } from './use-mnemonic-keys.ts'

/**
 * Access key: a made-up text editor whose menu names and items have an underlined letter. Hold Alt (Option on a Mac) and
 * press the letter of a menu to open it; with a menu open, a letter alone reaches an item. Edit holds two items on the
 * letter C, so the key cycles the highlight and Enter runs the one that holds it; Undo is disabled, so its letter finds it
 * and runs nothing; a letter with no item says so. A strip under the window shows the key seen, the control it reached and
 * the state's name, and a live region says what the key did. The same keys are on the screen for a mouse or a finger. A
 * key under them names the six states.
 *
 * The demonstration listens for the keys itself. It does not set the HTML `accesskey` attribute, whose chord the browser
 * and the platform choose: the page says so in words.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `access-key--menu-bar`.
 *
 * @param props - The state the specimen starts in: `open` starts with the Edit menu open, `closed` with none.
 * @returns The fake application with its window, strip, keys and state key.
 *
 * @example
 * ```tsx
 * <Mnemonics initialState="closed" />
 * ```
 */
export default function Mnemonics({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    mnemonicReducer,
    initialState === 'open',
    initialMnemonicState,
  )
  useMnemonicKeys(state, dispatch)

  return (
    <AppScreen>
      <div className={PAGE_COLUMN_CLASS}>
        <header data-specimen-head="">
          <p className={EYEBROW_CLASS}>Keyboard mnemonics</p>
          <h1 className="text-2xl font-semibold text-neutral-50">Access key</h1>
          <p
            data-specimen-intro
            className="mt-2 max-w-[572px] text-sm text-neutral-300"
          >
            Each menu and item shows one underlined letter. Hold Alt (Option,
            where the keyboard has one) and press the letter of a menu. With a
            menu open, press the letter of an item on its own.
          </p>
        </header>
        <MenuWindow dispatch={dispatch} state={state} />
        <KeyStrip state={state} />
        <KeyPad dispatch={dispatch} state={state} />
        <p className="max-w-[572px] text-sm text-neutral-300">
          These letters are this demonstration&apos;s own. A page&apos;s
          accesskey attribute is different: the browser and the platform pick
          its chord, and the browsers' own documentation lists Alt, Alt+Shift,
          Control+Option, Control+Alt and Control+Option+Shift as the ones in
          use.
        </p>
        <StateKey />
      </div>
    </AppScreen>
  )
}
