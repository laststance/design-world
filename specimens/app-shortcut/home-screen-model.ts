/** The pictures a shortcut can lead with. */
export type ShortcutIconName =
  'plus' | 'list' | 'scan' | 'clock' | 'bell' | 'chat' | 'pin'

/** One shortcut of an app: a title, a line under it and a picture, and where it lands inside the app. */
export interface QuickAction {
  /** The shortcut's id, unique in its app. */
  readonly id: string
  /** The shortcut's title, which names the screen of the app it opens on. */
  readonly label: string
  /** The quiet line under the title, or none. */
  readonly subtitle?: string
  /** The picture that leads the shortcut. */
  readonly icon: ShortcutIconName
}

/** The colours an app's icon can take, a key of {@link ICON_TONE_CLASS}. */
export type IconTone = 'emerald' | 'sky' | 'amber' | 'violet' | 'rose' | 'slate'

/** One app of the made-up home screen. */
export interface HomeApp {
  /** The app's id, unique on the home screen. */
  readonly id: string
  /** The app's name under its icon. */
  readonly name: string
  /** The letter that stands as the icon's picture. */
  readonly glyph: string
  /** The icon's colour. */
  readonly tone: IconTone
  /** The shortcuts the app offers, three or four; none when the app offers none. */
  readonly actions: readonly QuickAction[]
  /** Whether the app is still updating: its icon is dim and cannot open or offer shortcuts. */
  readonly isUpdating?: boolean
}

/** The notes app, first on the screen: four shortcuts, one of them with a line under it. */
export const NOTES_APP: HomeApp = {
  id: 'sorrelnib',
  name: 'Sorrelnib',
  glyph: 'S',
  tone: 'emerald',
  actions: [
    { id: 'new-note', label: 'New note', icon: 'plus' },
    { id: 'new-checklist', label: 'New checklist', icon: 'list' },
    { id: 'scan-page', label: 'Scan a page', icon: 'scan' },
    {
      id: 'last-note',
      label: 'Last note',
      subtitle: 'Pack list',
      icon: 'clock',
    },
  ],
}

/** The app that offers no shortcuts: its icon has no menu. */
export const PLAIN_APP: HomeApp = {
  id: 'orchard',
  name: 'Orchard',
  glyph: 'O',
  tone: 'rose',
  actions: [],
}

/** The app that is still updating: its icon is dim, takes the focus and opens nothing. */
export const UPDATING_APP: HomeApp = {
  id: 'sprout',
  name: 'Sprout',
  glyph: 'S',
  tone: 'slate',
  actions: [{ id: 'new-plant', label: 'New plant', icon: 'plus' }],
  isUpdating: true,
}

/** The apps of the made-up home screen, in order. One offers no shortcuts, and one is still updating. */
export const HOME_APPS: readonly HomeApp[] = [
  NOTES_APP,
  {
    id: 'curlewbox',
    name: 'Curlewbox',
    glyph: 'C',
    tone: 'sky',
    actions: [
      { id: 'todays-tides', label: "Today's tides", icon: 'clock' },
      { id: 'add-harbour', label: 'Add a harbour', icon: 'pin' },
      { id: 'set-alert', label: 'Set an alert', icon: 'bell' },
    ],
  },
  {
    id: 'pocketbook',
    name: 'Pocketbook',
    glyph: 'P',
    tone: 'amber',
    actions: [
      { id: 'add-expense', label: 'Add an expense', icon: 'plus' },
      { id: 'scan-receipt', label: 'Scan a receipt', icon: 'scan' },
      {
        id: 'this-month',
        label: 'This month',
        subtitle: '3 days left',
        icon: 'clock',
      },
    ],
  },
  {
    id: 'beacon',
    name: 'Beacon',
    glyph: 'B',
    tone: 'violet',
    actions: [
      { id: 'new-message', label: 'New message', icon: 'chat' },
      { id: 'unread', label: 'Unread', subtitle: '4 chats', icon: 'bell' },
      { id: 'pinned-chat', label: 'Pinned chat', icon: 'pin' },
    ],
  },
  PLAIN_APP,
  UPDATING_APP,
]

/** What the phone shows now: the home screen, or an app, with the screen of it the reader landed on. */
interface HomeScreenState {
  /** The app that is open, or `null` while the home screen shows. */
  readonly openAppId: string | null
  /** The shortcut the app was opened with, or `null` when it opened on its start screen. */
  readonly openActionId: string | null
  /** The sentence the result line shows: what the last press or shortcut did. */
  readonly message: string
}

/** What can happen on the home screen. */
type HomeScreenEvent =
  | { readonly type: 'launch'; readonly appId: string }
  | {
      readonly type: 'shortcut'
      readonly appId: string
      readonly actionId: string
    }
  | { readonly type: 'home' }

/** What the result line says before anything is pressed. */
const FIRST_MESSAGE = 'Nothing opened yet.'

/**
 * Gives the state the home screen starts in: no app open.
 *
 * The specimen calls it once when it mounts.
 *
 * @returns The starting state.
 *
 * @example
 * ```ts
 * initialHomeScreenState().openAppId // => null
 * ```
 */
export function initialHomeScreenState(): HomeScreenState {
  return { openAppId: null, openActionId: null, message: FIRST_MESSAGE }
}

/**
 * Finds an app of the home screen.
 *
 * @param id - The app's id.
 * @returns The app, or `undefined` when none has the id.
 *
 * @example
 * ```ts
 * appOf('curlewbox')?.name // => 'Curlewbox'
 * ```
 */
export function appOf(id: string): HomeApp | undefined {
  return HOME_APPS.find((app) => app.id === id)
}

/**
 * Names the screen the phone shows, for the card beside the home screen: the home screen, an app on its start screen, or
 * an app on the screen a shortcut opened it on.
 *
 * @param state - What the phone shows.
 * @returns The words of the screen.
 *
 * @example
 * ```ts
 * screenNameOf({ openAppId: 'sorrelnib', openActionId: 'new-note', message: '' }) // => 'Sorrelnib: New note'
 * ```
 */
export function screenNameOf(state: HomeScreenState): string {
  const app = state.openAppId === null ? undefined : appOf(state.openAppId)
  // No app open: the home screen shows
  if (app === undefined) {
    return 'Home screen'
  }
  const action = app.actions.find(
    (candidate) => candidate.id === state.openActionId,
  )
  return action === undefined
    ? `${app.name}: start screen`
    : `${app.name}: ${action.label}`
}

/**
 * The home screen's reducer: pressing an icon opens its app on the start screen, choosing a shortcut starts the app on that
 * action's own screen, and an app that is still updating only says so.
 *
 * `useReducer` in the specimen calls it for every press and every shortcut.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * reduceHomeScreen(initialHomeScreenState(), { type: 'shortcut', appId: 'sorrelnib', actionId: 'new-note' }).message
 * // => 'Sorrelnib opened straight on "New note". Its start screen was skipped.'
 * ```
 */
export function reduceHomeScreen(
  state: HomeScreenState,
  event: HomeScreenEvent,
): HomeScreenState {
  // Going back puts the home screen on, whatever the phone showed
  if (event.type === 'home') {
    return {
      openAppId: null,
      openActionId: null,
      message: 'Back on the home screen.',
    }
  }
  const app = appOf(event.appId)
  // An id that is no app of the screen changes nothing
  if (app === undefined) {
    return state
  }
  // An app that is still updating cannot open, and offers no shortcuts
  if (app.isUpdating === true) {
    return {
      ...state,
      message: `${app.name} is still updating and cannot open yet.`,
    }
  }
  // A press on an icon opens the app on its start screen
  if (event.type === 'launch') {
    return {
      openAppId: app.id,
      openActionId: null,
      message: `${app.name} opened on its start screen.`,
    }
  }
  const action = app.actions.find(
    (candidate) => candidate.id === event.actionId,
  )
  // A shortcut the app does not have changes nothing
  if (action === undefined) {
    return state
  }
  return {
    openAppId: app.id,
    openActionId: action.id,
    message: `${app.name} opened straight on "${action.label}". Its start screen was skipped.`,
  }
}
