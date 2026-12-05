import type { ReactElement, ReactNode } from 'react'

/** One drawing of a {@link FadeStack}: a name and what is drawn. */
export interface FadeLayer {
  /** Names the layer, so that the stack's `active` list can say which ones show. */
  readonly id: string
  /** What the layer draws: an icon, a mark or a few words. */
  readonly node: ReactNode
}

/** What {@link FadeStack} draws. */
interface FadeStackProps {
  /** Every drawing the stack can show, in the order they are laid on each other. */
  readonly layers: readonly FadeLayer[]
  /** The ids of the layers that show now; the others are kept at no opacity. */
  readonly active: readonly string[]
  /**
   * Whether the layers are pictures beside words, hidden from assistive technology. When they are not (the layer holds
   * the only words of a control), only the layers that are not showing are hidden from it.
   */
  readonly isDecorative?: boolean
  /** Classes for the stack's own box. */
  readonly className?: string
}

/**
 * Draws a state's mark so that a change of state cross-fades it: every layer stays in the page, one on top of another in
 * the same cell, and the ones that are active fade in while the others fade out, over one short time. Nothing is
 * removed or born in one frame, so the old drawing leaves as the new one arrives, and a change that comes back in the
 * middle of a fade turns round from where it is. Under reduced motion there is no transition: the layers swap at once and
 * the new state still shows.
 *
 * The icon ring, the phase mark, the stop controls and the state pill of the menu bar extra layouts draw their state
 * through it.
 *
 * @param props - The layers, which of them show, whether they are decorative and the stack's classes.
 * @returns The stack.
 *
 * @example
 * ```tsx
 * <FadeStack
 *   active={['stop']}
 *   layers={[{ id: 'stop', node: <Glyph name="stop" /> }, { id: 'clear', node: <Glyph name="clear" /> }]}
 * />
 * ```
 */
export function FadeStack({
  layers,
  active,
  isDecorative = true,
  className = '',
}: FadeStackProps): ReactElement {
  return (
    <span
      aria-hidden={isDecorative ? 'true' : undefined}
      className={`inline-grid place-items-center ${className}`}
      data-fade-stack=""
    >
      {layers.map((layer) => {
        const isShown = active.includes(layer.id)
        return (
          <span
            aria-hidden={isShown ? undefined : 'true'}
            className={`col-start-1 row-start-1 inline-grid place-items-center motion-safe:transition-opacity motion-safe:duration-150 ${isShown ? 'opacity-100' : 'opacity-0'}`}
            data-fade-layer={layer.id}
            data-shown={isShown ? '' : undefined}
            key={layer.id}
          >
            {layer.node}
          </span>
        )
      })}
    </span>
  )
}
