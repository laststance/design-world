import type { KeyRow } from '../shared/KeyList.tsx'
import { initialListboxState } from '../shared/listbox-model.ts'
import type { ListboxOption, ListboxState } from '../shared/listbox-model.ts'

/** One option of the sample lists: its words, and a few words at its end that say why it is as it is. */
export interface ChoiceOption extends ListboxOption {
  /** The quiet words at the end of the option, such as why it is off. */
  readonly detail?: string
}

/** The reminder sounds of the made-up app Plinthwren, in order. One of them is not downloaded, so it cannot be chosen. */
export const SOUND_OPTIONS: readonly ChoiceOption[] = [
  { id: 'chime', label: 'Chime' },
  { id: 'dewdrop', label: 'Dewdrop' },
  { id: 'ember', label: 'Ember' },
  { id: 'fern', label: 'Fern' },
  { id: 'gust', label: 'Gust' },
  { id: 'harp', label: 'Harp', isDisabled: true, detail: 'Not downloaded' },
  { id: 'lantern', label: 'Lantern' },
  { id: 'marimba', label: 'Marimba' },
]

/** The kinds of notice Plinthwren can send, in two groups. Security alerts are always on, so that option is off to change. */
export const TOPIC_OPTIONS: readonly ChoiceOption[] = [
  { id: 'mentions', label: 'Mentions', group: 'Activity' },
  { id: 'replies', label: 'Replies', group: 'Activity' },
  { id: 'shared-files', label: 'Shared files', group: 'Activity' },
  { id: 'reminders', label: 'Reminders', group: 'Activity' },
  { id: 'weekly-summary', label: 'Weekly summary', group: 'Account' },
  { id: 'billing', label: 'Billing notices', group: 'Account' },
  {
    id: 'security',
    label: 'Security alerts',
    group: 'Account',
    isDisabled: true,
    detail: 'Always on',
  },
]

/** The sound list starts on Chime, which is chosen because the focus is on it. */
export const INITIAL_SOUND_STATE: ListboxState = initialListboxState('chime', [
  'chime',
])

/** The notice list starts with Mentions chosen and Security alerts, which cannot be turned off, chosen too. */
export const INITIAL_TOPIC_STATE: ListboxState = initialListboxState(
  'mentions',
  ['mentions', 'security'],
)

/** What the status line says before anything is changed. */
export const FIRST_MESSAGE = 'Nothing changed yet.'

/** The keys of the two lists, for the list of keys under them. */
export const KEY_ROWS: readonly KeyRow[] = [
  {
    keys: 'Up, Down',
    words: 'Move the focus one option, and stop at the ends.',
  },
  {
    keys: 'Home, End',
    words: 'Move the focus to the first or the last option.',
  },
  {
    keys: 'A letter',
    words: 'Jump to the next option that starts with it; type on to narrow.',
  },
  {
    keys: 'Space',
    words:
      'Choose the focused option. In Notify me about it flips the option on or off.',
  },
  {
    keys: 'Shift + Up, Down',
    words: 'Notify me about: move, and flip the option you land on.',
  },
  {
    keys: 'Shift + Space',
    words:
      'Notify me about: choose every option from the last choice to the focus.',
  },
  {
    keys: 'Ctrl + Shift + Home, End',
    words:
      'Notify me about: choose from the focus to the first or last option.',
  },
  {
    keys: 'Ctrl + A',
    words: 'Notify me about: choose every option, or none when all are chosen.',
  },
]

/**
 * Says in a sentence which sound is chosen, for the status line.
 *
 * The Choices specimen calls it after every change to the sound list.
 *
 * @param state - The sound list's state.
 * @returns A sentence that names the chosen sound.
 *
 * @example
 * ```ts
 * soundMessage(INITIAL_SOUND_STATE) // => 'Reminder sound is Chime.'
 * ```
 */
export function soundMessage(state: ListboxState): string {
  const chosen = SOUND_OPTIONS.find((option) =>
    state.selectedIds.includes(option.id),
  )
  return `Reminder sound is ${chosen?.label ?? 'not chosen'}.`
}

/**
 * Says in a sentence which notices are on, for the status line.
 *
 * The Choices specimen calls it after every change to the notice list.
 *
 * @param state - The notice list's state.
 * @returns A sentence that names the chosen notices and counts them.
 *
 * @example
 * ```ts
 * topicMessage(INITIAL_TOPIC_STATE) // => 'Notify me about: Mentions, Security alerts (2 of 7).'
 * ```
 */
export function topicMessage(state: ListboxState): string {
  const names = TOPIC_OPTIONS.filter((option) =>
    state.selectedIds.includes(option.id),
  ).map((option) => option.label)
  return `Notify me about: ${names.length === 0 ? 'nothing' : names.join(', ')} (${String(names.length)} of ${String(TOPIC_OPTIONS.length)}).`
}
