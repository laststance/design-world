import { Popover } from '@base-ui/react/popover'
import type { ReactElement } from 'react'

import { AppGrid } from './AppGrid.tsx'
import {
  EMPTY_PANEL_CLASS,
  EMPTY_TEXT_CLASS,
  EMPTY_TITLE_CLASS,
  GRID_CLASS,
  PANEL_CAPTION_CLASS,
  PANEL_HEAD_CLASS,
  PANEL_TITLE_CLASS,
  SKELETON_GLYPH_CLASS,
  SKELETON_NAME_CLASS,
  SKELETON_TILE_CLASS,
} from './class-names.ts'
import { WAFFLE_APPS } from './waffle-model.ts'
import type { AppId, PanelStatus } from './waffle-model.ts'

/** The caption beside the panel's title, for each thing the panel can show. */
const CAPTIONS: Readonly<Record<PanelStatus, string>> = {
  ready: 'Arrows move, Enter opens',
  loading: 'Loading apps…',
  empty: 'Nothing to open',
}

/** What {@link PanelBody} shows and where a choice goes. */
interface PanelBodyProps {
  /** What the panel shows: the tiles, the placeholders or the empty message. */
  readonly status: PanelStatus
  /** The id of the app the page shows. */
  readonly currentAppId: AppId
  /** Called with the app's id when its tile is pressed. */
  readonly onChoose: (appId: AppId) => void
}

/**
 * The placeholders a slow connection leaves in the panel: one for each app, an icon square and a name bar, so that the
 * panel keeps its size when the tiles arrive. They are a picture: nothing in them takes focus or is read.
 *
 * @returns The placeholders.
 */
function PlaceholderGrid(): ReactElement {
  return (
    <ul aria-hidden="true" className={GRID_CLASS}>
      {WAFFLE_APPS.map((app) => (
        <li className={SKELETON_TILE_CLASS} key={app.id}>
          <span className={SKELETON_GLYPH_CLASS} />
          <span className={SKELETON_NAME_CLASS} />
        </li>
      ))}
    </ul>
  )
}

/**
 * The message of a workspace with no apps: a dashed box that says "No apps yet" and what would fill it.
 *
 * @returns The message.
 */
function EmptyMessage(): ReactElement {
  return (
    <div className={EMPTY_PANEL_CLASS}>
      <p className={EMPTY_TITLE_CLASS}>No apps yet</p>
      <p className={EMPTY_TEXT_CLASS}>
        The apps your team turns on will show up here.
      </p>
    </div>
  )
}

/**
 * Everything inside the Apps panel: its title (which names the popup), a caption that says what the panel holds or
 * is waiting for, and then the tiles, the placeholders or the empty message. While the apps come, the panel is
 * `aria-busy`.
 *
 * The specimen draws it inside the popover's popup.
 *
 * @param props - What the panel shows, the current app and the choice handler.
 * @returns The panel's content.
 *
 * @example
 * ```tsx
 * <PanelBody currentAppId="notes" onChoose={choose} status="ready" />
 * ```
 */
export function PanelBody({
  status,
  currentAppId,
  onChoose,
}: PanelBodyProps): ReactElement {
  return (
    <div aria-busy={status === 'loading'}>
      <div className={PANEL_HEAD_CLASS}>
        <Popover.Title className={PANEL_TITLE_CLASS}>Apps</Popover.Title>
        <p className={PANEL_CAPTION_CLASS}>{CAPTIONS[status]}</p>
      </div>
      {/* The panel shows one of three things, never a mix */}
      {status === 'ready' ? (
        <AppGrid currentAppId={currentAppId} onChoose={onChoose} />
      ) : null}
      {status === 'loading' ? <PlaceholderGrid /> : null}
      {status === 'empty' ? <EmptyMessage /> : null}
    </div>
  )
}
