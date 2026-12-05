import type {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
} from 'react'

import {
  BODY_CLASS,
  FRAME_CLASS,
  LIGHT_CLASS,
  PANEL_CLASS,
  TITLE_CLASS,
} from './class-names.ts'
import type { SpotlightCardData } from './spotlight-model.ts'

/** A style that carries the two custom properties the light is centred on. */
export interface LightStyle extends CSSProperties {
  '--x'?: string
  '--y'?: string
}

/** What {@link SpotlightFace} draws. */
interface SpotlightFaceProps {
  /** The card's words. */
  readonly card: SpotlightCardData
  /** The card's button, or a look-alike for the state key. */
  readonly action: ReactNode
  /** The handlers of the live card; the samples of the key have none. */
  readonly handlers?: {
    readonly onPointerEnter: (event: ReactPointerEvent<HTMLElement>) => void
    readonly onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
    readonly onPointerLeave: (event: ReactPointerEvent<HTMLElement>) => void
  }
  /** For a sample of the key: the light held on at a place, as the pointer would hold it. */
  readonly held?: { readonly style: LightStyle }
}

/**
 * The look of a spotlight card: a frame whose border can light, an opaque panel, the light, the words and the action.
 * A live card and the samples of the key both draw it, so that a pinned sample is the same markup and the same classes
 * as the card it names; only the pointer is replaced by `data-pointer` and two properties.
 *
 * @param props - The card's words, its action, and either the live card's handlers or a held light.
 * @returns The card.
 *
 * @example
 * ```tsx
 * <SpotlightFace action={<button type="button">Open</button>} card={{ id: 'rain-log', title: 'Rain log', body: 'Daily readings.' }} />
 * ```
 */
export function SpotlightFace({
  card,
  action,
  handlers,
  held,
}: SpotlightFaceProps): ReactElement {
  return (
    <article
      className={FRAME_CLASS}
      data-pointer={held === undefined ? undefined : ''}
      data-spotlight-card={card.id}
      onPointerEnter={handlers?.onPointerEnter}
      onPointerLeave={handlers?.onPointerLeave}
      onPointerMove={handlers?.onPointerMove}
      style={held?.style}
    >
      <div className={PANEL_CLASS}>
        <span aria-hidden="true" className={LIGHT_CLASS} />
        <h3 className={TITLE_CLASS}>{card.title}</h3>
        <p className={BODY_CLASS}>{card.body}</p>
        {action}
      </div>
    </article>
  )
}
