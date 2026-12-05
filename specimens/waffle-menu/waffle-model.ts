import type { SpecimenState } from '../../lib/specimen-states.ts'

/** How many tiles stand in a row of the panel. */
export const COLUMNS = 3

/** How long the panel shows its placeholders while a slow connection brings the apps, in milliseconds. */
export const LOADING_MS = 1200

/** The hue of an app's icon square, which the class list maps to colours. */
export type AppTone = 'sky' | 'amber' | 'emerald' | 'violet' | 'rose' | 'slate'

/** The ids of the nine apps of the made-up workspace, in the order the panel lists them. */
const APP_IDS = [
  'notes',
  'calendar',
  'files',
  'chat',
  'tables',
  'forms',
  'tasks',
  'photos',
  'vault',
] as const

/** The id of an app of the made-up workspace. */
export type AppId = (typeof APP_IDS)[number]

/** One app of the made-up workspace, as the panel's tile shows it. */
export interface WaffleApp {
  /** The app's id, unique in the list. */
  readonly id: AppId
  /** The name under the tile's icon: short, so that it fits a tile. */
  readonly name: string
  /** The hue of the icon's square. */
  readonly tone: AppTone
  /** Whether the app is locked: the reader's plan does not include it. */
  readonly isLocked: boolean
}

/** What each app is, by its id. */
const APP_FACTS: Readonly<Record<AppId, Omit<WaffleApp, 'id'>>> = {
  notes: { name: 'Notes', tone: 'amber', isLocked: false },
  calendar: { name: 'Calendar', tone: 'sky', isLocked: false },
  files: { name: 'Files', tone: 'slate', isLocked: false },
  chat: { name: 'Chat', tone: 'emerald', isLocked: false },
  tables: { name: 'Tables', tone: 'violet', isLocked: false },
  forms: { name: 'Forms', tone: 'rose', isLocked: false },
  tasks: { name: 'Tasks', tone: 'emerald', isLocked: false },
  photos: { name: 'Photos', tone: 'sky', isLocked: false },
  vault: { name: 'Vault', tone: 'slate', isLocked: true },
}

/**
 * Gives an app of the made-up workspace by its id.
 *
 * The reducer, the grid and the state key ask it.
 *
 * @param id - The app's id.
 * @returns The app.
 *
 * @example
 * ```ts
 * appOf('vault').isLocked // => true
 * ```
 */
export function appOf(id: AppId): WaffleApp {
  return { id, ...APP_FACTS[id] }
}

/** The nine apps of the made-up workspace, in the order the panel lists them. */
export const WAFFLE_APPS: readonly WaffleApp[] = APP_IDS.map(appOf)

/** The app the page starts in, which the panel marks as the current one. */
const START_APP_ID: AppId = 'notes'

/** The scenarios of the made-up network, in the order the switch lists them. */
const SCENARIO_IDS = ['normal', 'slow', 'empty'] as const

/** What the made-up network does when the panel opens. */
type Scenario = (typeof SCENARIO_IDS)[number]

/** The words each scenario shows on the switch. */
const SCENARIO_LABELS: Readonly<Record<Scenario, string>> = {
  normal: 'Apps load',
  slow: 'Slow network',
  empty: 'No apps',
}

/** The choices of the scenario switch, with the words each one shows. */
export const SCENARIO_CHOICES: readonly {
  readonly value: Scenario
  readonly label: string
}[] = SCENARIO_IDS.map((value) => ({ value, label: SCENARIO_LABELS[value] }))

/** What the panel shows: its tiles, its placeholders while the apps come, or its empty message. */
export type PanelStatus = 'ready' | 'loading' | 'empty'

/** Everything the page is: whether the panel is open, what it shows, the current app and the words of the status. */
export interface WaffleState {
  /** Whether the panel is open. */
  readonly isOpen: boolean
  /** What the made-up network does the next time the panel opens. */
  readonly scenario: Scenario
  /** What the open panel shows. */
  readonly status: PanelStatus
  /** The id of the app the page shows, which its tile marks as current. */
  readonly currentAppId: AppId
  /** The sentence the live region says. */
  readonly message: string
}

/** What happens to a {@link WaffleState}. */
type WaffleAction =
  | { readonly type: 'open-change'; readonly isOpen: boolean }
  | { readonly type: 'scenario'; readonly scenario: Scenario }
  | { readonly type: 'loaded' }
  | { readonly type: 'choose'; readonly appId: AppId }

/**
 * Says what the panel shows for a scenario: the apps, the placeholders that wait for them, or the empty message.
 *
 * {@link waffleReducer} asks it whenever the panel opens or the scenario changes while it is open.
 *
 * @param scenario - What the made-up network does.
 * @returns The panel's status.
 *
 * @example
 * ```ts
 * statusFor('slow') // => 'loading'
 * ```
 */
export function statusFor(scenario: Scenario): PanelStatus {
  // A slow network leaves the panel on its placeholders until the apps come
  if (scenario === 'slow') {
    return 'loading'
  }
  // A workspace with no apps shows the empty message
  if (scenario === 'empty') {
    return 'empty'
  }
  return 'ready'
}

/**
 * Gives the state the page starts in: the Notes app current, the network answering at once, and the panel open or
 * closed as the specimen's state says.
 *
 * The specimen calls it once when it mounts.
 *
 * @param initialState - The state the specimen starts in.
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialWaffleState('open').isOpen // => true
 * ```
 */
export function initialWaffleState(initialState: SpecimenState): WaffleState {
  const isOpen = initialState === 'open'
  return {
    isOpen,
    scenario: 'normal',
    status: 'ready',
    currentAppId: START_APP_ID,
    // The sentence matches the state, so that a screen reader is told what the first look shows
    message: isOpen
      ? openMessageOf('ready')
      : 'Press the Apps button to open the panel.',
  }
}

/**
 * Says in words what an open panel holds, for the live region.
 *
 * @param status - What the panel shows.
 * @returns The sentence.
 */
function openMessageOf(status: PanelStatus): string {
  // The sentence says what the reader will find, so that a screen reader does not wait for the tiles
  if (status === 'loading') {
    return 'Apps panel open. Loading apps.'
  }
  // An empty list is announced as such
  if (status === 'empty') {
    return 'Apps panel open. No apps yet.'
  }
  return 'Apps panel open.'
}

/**
 * Works out the state after something happens to the page: the panel opens or closes, the scenario changes, the apps
 * arrive, or a tile is chosen.
 *
 * The specimen runs it as its reducer.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * waffleReducer(initialWaffleState('closed'), { type: 'choose', appId: 'calendar' }).currentAppId // => 'calendar'
 * ```
 */
export function waffleReducer(
  state: WaffleState,
  action: WaffleAction,
): WaffleState {
  // Each kind of action has its own next state
  switch (action.type) {
    case 'open-change': {
      // A change to the state the panel is already in says nothing new
      if (action.isOpen === state.isOpen) {
        return state
      }
      // Opening shows what the scenario says; closing keeps what was chosen, if anything
      if (action.isOpen) {
        const status = statusFor(state.scenario)
        return {
          ...state,
          isOpen: true,
          status,
          message: openMessageOf(status),
        }
      }
      return { ...state, isOpen: false, message: 'Apps panel closed.' }
    }
    case 'scenario': {
      const status = statusFor(action.scenario)
      return {
        ...state,
        scenario: action.scenario,
        // An open panel changes at once; a closed one waits for its next opening
        status: state.isOpen ? status : state.status,
        message: `The network now answers: ${scenarioWords(action.scenario)}.`,
      }
    }
    case 'loaded': {
      // The apps arrive only for a panel that is open and waiting for them
      if (!state.isOpen || state.status !== 'loading') {
        return state
      }
      return { ...state, status: 'ready', message: 'Apps loaded.' }
    }
    case 'choose': {
      const app = appOf(action.appId)
      // A locked app says so and leaves the panel open, where the reader can pick another
      if (app.isLocked) {
        return {
          ...state,
          message: `${app.name} is locked. Ask an administrator for access.`,
        }
      }
      return {
        ...state,
        isOpen: false,
        currentAppId: app.id,
        message: `Opened ${app.name}.`,
      }
    }
  }
}

/**
 * Says a scenario in words, for the status line.
 *
 * @param scenario - What the made-up network does.
 * @returns The words.
 */
function scenarioWords(scenario: Scenario): string {
  return SCENARIO_LABELS[scenario].toLowerCase()
}

/** The names of the page's states, which the status line shows. */
const PHASE_NAMES = {
  closed: 'Closed',
  open: 'Open',
  loading: 'Loading',
  empty: 'Empty',
} as const

/**
 * Names the state the page is in, for the status line: the panel closed, open with its apps, waiting for them or empty.
 *
 * The specimen calls it on every render.
 *
 * @param state - The page's state.
 * @returns One of the names of {@link PHASE_NAMES}.
 *
 * @example
 * ```ts
 * phaseOf(initialWaffleState('open')) // => 'Open'
 * ```
 */
export function phaseOf(
  state: WaffleState,
): (typeof PHASE_NAMES)[keyof typeof PHASE_NAMES] {
  // A closed panel is closed, whatever it would show
  if (!state.isOpen) {
    return PHASE_NAMES.closed
  }
  // A list that is still on its way has its own phase
  if (state.status === 'loading') {
    return PHASE_NAMES.loading
  }
  // An empty list has its own phase
  if (state.status === 'empty') {
    return PHASE_NAMES.empty
  }
  return PHASE_NAMES.open
}
