import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_BOX_CLASS,
  SAMPLE_CHIP_BASE_CLASS,
  SAMPLE_CHIP_CLASS,
} from './class-names.ts'
import { KeyCaps } from './KeyStrip.tsx'
import type { KeySeen, Phase } from './mnemonic-model.ts'
import { MnemonicLabel } from './MnemonicLabel.tsx'

/** One control drawn small on a sample: its words, its letter and its look. */
interface Chip {
  readonly label: string
  readonly mnemonic: string
  readonly look: keyof typeof SAMPLE_CHIP_CLASS
}

/** What {@link SampleStrip} draws. */
interface SampleStripProps {
  /** The state the sample pins, which the end-to-end spec finds it by. */
  readonly phase: Phase
  /** The key seen. */
  readonly seen: KeySeen | null
  /** The control reached, as the strip writes it. */
  readonly reached: string
  /** The controls drawn under the strip, each in its look. */
  readonly chips: readonly Chip[]
}

/**
 * A strip pinned in one state, for the state key: the key caps, the control reached and the controls in their looks. It is
 * a picture, so it holds nothing that takes focus.
 *
 * @param props - The phase, the key, the control reached and the chips.
 * @returns The sample.
 */
function SampleStrip({
  phase,
  seen,
  reached,
  chips,
}: SampleStripProps): ReactElement {
  return (
    <div className={SAMPLE_BOX_CLASS} data-sample={phase}>
      <KeyCaps seen={seen} />
      <p className="text-xs text-neutral-200">Reached: {reached}</p>
      <div className="flex flex-wrap gap-1">
        {chips.map((chip) => (
          <span
            className={`${SAMPLE_CHIP_BASE_CLASS} ${SAMPLE_CHIP_CLASS[chip.look]}`}
            key={chip.label}
          >
            <MnemonicLabel label={chip.label} mnemonic={chip.mnemonic} />
          </span>
        ))}
      </div>
    </div>
  )
}

/** The six states of the editor, each with a sample and a sentence. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'idle',
    name: 'Idle',
    description:
      'No menu is open. Every menu name shows its letter underlined, and a letter on its own does nothing.',
    sample: (
      <SampleStrip
        chips={[
          { label: 'File', mnemonic: 'f', look: 'plain' },
          { label: 'Edit', mnemonic: 'e', look: 'plain' },
        ]}
        phase="idle"
        reached="nothing"
        seen={null}
      />
    ),
  },
  {
    id: 'menu-open',
    name: 'Menu open',
    description:
      'Alt and the menu letter opened a menu. Now a letter alone reaches an item of it.',
    sample: (
      <SampleStrip
        chips={[
          { label: 'File', mnemonic: 'f', look: 'open' },
          { label: 'Save', mnemonic: 's', look: 'plain' },
        ]}
        phase="menu-open"
        reached="File menu"
        seen={{ letter: 'f', hasModifier: true }}
      />
    ),
  },
  {
    id: 'key-pressed',
    name: 'Key pressed',
    description:
      'A letter with one match ran its item at once, the menu closed and the document shows the command.',
    sample: (
      <SampleStrip
        chips={[{ label: 'Save', mnemonic: 's', look: 'done' }]}
        phase="key-pressed"
        reached="File > Save"
        seen={{ letter: 's', hasModifier: false }}
      />
    ),
  },
  {
    id: 'conflict',
    name: 'Conflict cycling',
    description:
      'Two items share the letter. It does not run either: it moves the highlight to the next, and Enter runs the one that holds it.',
    sample: (
      <SampleStrip
        chips={[
          { label: 'Copy', mnemonic: 'c', look: 'plain' },
          { label: 'Clear', mnemonic: 'c', look: 'highlight' },
        ]}
        phase="conflict"
        reached="Edit > Clear"
        seen={{ letter: 'c', hasModifier: false }}
      />
    ),
  },
  {
    id: 'no-match',
    name: 'No match',
    description:
      'The letter belongs to nothing here. The strip says so in words, and nothing moves.',
    sample: (
      <SampleStrip
        chips={[{ label: 'Open', mnemonic: 'o', look: 'plain' }]}
        phase="no-match"
        reached="nothing"
        seen={{ letter: 'q', hasModifier: false }}
      />
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled item',
    description:
      'The letter reaches an item that is switched off. It is found, it is dashed and dim, and nothing runs.',
    sample: (
      <SampleStrip
        chips={[{ label: 'Undo', mnemonic: 'u', look: 'dashed' }]}
        phase="disabled"
        reached="Edit > Undo"
        seen={{ letter: 'u', hasModifier: false }}
      />
    ),
  },
]

/**
 * The key of the editor's six states, each pinned and named under the live window.
 *
 * The specimen draws it once, at the bottom. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="The six states of the editor, held still and named. The window above is the live one."
      states={NAMED_STATES}
    />
  )
})
