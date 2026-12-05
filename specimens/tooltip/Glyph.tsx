import type { ReactElement } from 'react'

import type { ToolbarActionId } from './toolbar-model.ts'

/**
 * The picture inside an icon button of the toolbar: a letter for Bold and Italic, a drawn icon for Add link and Share.
 * The text buttons (Archive, Trash) write their own name and never ask for one.
 *
 * The toolbar draws it inside each icon button, and the state key draws it inside each sample of one. It is hidden from
 * assistive technology: the button's `aria-label` is its name.
 *
 * @param props - The id of the button the glyph is for.
 * @returns The glyph.
 *
 * @example
 * ```tsx
 * <Glyph id="link" />
 * ```
 */
export function Glyph({ id }: { readonly id: ToolbarActionId }): ReactElement {
  // Bold and italic are letters drawn in their own style
  if (id === 'bold' || id === 'italic') {
    return (
      <span
        aria-hidden="true"
        className={id === 'italic' ? 'font-serif italic' : 'font-bold'}
      >
        {id === 'bold' ? 'B' : 'I'}
      </span>
    )
  }
  return (
    <svg
      aria-hidden="true"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      {id === 'link' ? (
        <>
          <rect height="6" rx="3" width="11" x="2" y="9" />
          <rect height="6" rx="3" width="11" x="11" y="9" />
        </>
      ) : (
        <path d="M7 17 17 7M9 7h8v8" />
      )}
    </svg>
  )
}
