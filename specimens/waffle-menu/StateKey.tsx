import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { TileFace } from './AppTile.tsx'
import {
  EMPTY_TEXT_CLASS,
  EMPTY_TITLE_CLASS,
  PINNED_TILE_CLASS,
  PINNED_WAFFLE_CLASS,
  SAMPLE_EMPTY_CLASS,
  SAMPLE_SKELETON_NAME_CLASS,
  SAMPLE_SKELETON_ROW_CLASS,
  SAMPLE_TILE_CLASS,
  SAMPLE_WAFFLE_CLASS,
  SKELETON_GLYPH_CLASS,
  SKELETON_TILE_CLASS,
} from './class-names.ts'
import { appOf, WAFFLE_APPS } from './waffle-model.ts'
import type { AppId } from './waffle-model.ts'
import { WaffleDots } from './WaffleDots.tsx'

/** What {@link SampleButton} draws. */
interface SampleButtonProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The state the button is pinned in: a key of {@link PINNED_WAFFLE_CLASS}. */
  readonly pinned: keyof typeof PINNED_WAFFLE_CLASS
}

/**
 * The Apps button pinned in one state, for the state key: the same circle and nine dots as the real button, with the
 * state held on by plain classes instead of by the pointer, the keyboard or the panel. It is a `span`, so nothing in the
 * key can take focus.
 *
 * @param props - The sample's id and its pinned state.
 * @returns The sample button.
 */
function SampleButton({ id, pinned }: SampleButtonProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_WAFFLE_CLASS} ${PINNED_WAFFLE_CLASS[pinned]}`}
      data-sample={id}
    >
      <WaffleDots />
    </span>
  )
}

/** What {@link SampleTile} draws. */
interface SampleTileProps {
  /** The id the sample carries as `data-sample`. */
  readonly id: string
  /** The id of the app the tile shows. */
  readonly appId: AppId
  /** The state the tile is pinned in: a key of {@link PINNED_TILE_CLASS}. */
  readonly pinned: keyof typeof PINNED_TILE_CLASS
}

/**
 * A tile pinned in one state, for the state key: the same face as a real tile, with the state held on by plain classes.
 *
 * @param props - The sample's id, the app it shows and its pinned state.
 * @returns The sample tile.
 */
function SampleTile({ id, appId, pinned }: SampleTileProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_TILE_CLASS} ${PINNED_TILE_CLASS[pinned]}`}
      data-sample={id}
    >
      <TileFace app={appOf(appId)} isCurrent={pinned === 'current'} />
    </span>
  )
}

/**
 * The states of the Apps button and of its panel, named. The page above shows each of them as it is used; here each is
 * held still beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'Nine small dots in a 44 px circle with no fill. The panel is not on the page at all.',
    sample: <SampleButton id="closed" pinned="rest" />,
  },
  {
    id: 'open',
    name: 'Open',
    description:
      'The panel is open under the button, and the circle keeps a pale fill for as long as it stays.',
    sample: <SampleButton id="open" pinned="open" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the button: the circle fills with a faint wash. A touch screen has no hover.',
    sample: <SampleButton id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on the button: a white ring stands off the circle. Inside the panel, the tile with the focus has the ring.',
    sample: <SampleButton id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the button: the circle turns brighter than it does under the pointer.',
    sample: <SampleButton id="press" pinned="press" />,
  },
  {
    id: 'current',
    name: 'Current',
    description:
      'The tile of the app on screen has a pale fill and a border, says Current in a word, and is marked aria-current.',
    sample: <SampleTile appId="notes" id="current" pinned="current" />,
  },
  {
    id: 'locked',
    name: 'Locked',
    description:
      'A tile for an app the plan lacks has a dashed border and dimmer words. It still takes focus, and pressing it says why it does not open.',
    sample: <SampleTile appId="vault" id="locked" pinned="locked" />,
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'While a slow network brings the apps, the panel holds placeholders of the same size, so that nothing moves when the tiles arrive.',
    sample: (
      <div className={SAMPLE_SKELETON_ROW_CLASS} data-sample="loading">
        {WAFFLE_APPS.slice(0, 3).map((app) => (
          <span className={SKELETON_TILE_CLASS} key={app.id}>
            <span className={SKELETON_GLYPH_CLASS} />
            <span className={SAMPLE_SKELETON_NAME_CLASS} />
          </span>
        ))}
      </div>
    ),
  },
  {
    id: 'empty',
    name: 'Empty',
    description:
      'A workspace with no apps shows "No apps yet" in a dashed box, and the panel still closes with Escape.',
    sample: (
      <div className={SAMPLE_EMPTY_CLASS} data-sample="empty">
        <p className={EMPTY_TITLE_CLASS}>No apps yet</p>
        <p className={EMPTY_TEXT_CLASS}>Nothing to open.</p>
      </div>
    ),
  },
]

/**
 * The key of the waffle's states: a list with a pinned sample of each state beside its name and a sentence. The page
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a press re-renders the page and leaves the key alone.
 * The specimen draws it under the network switch.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the Apps button and of its panel, held still and named. Use the page above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
