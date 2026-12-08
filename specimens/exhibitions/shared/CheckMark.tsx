import type { ReactElement } from 'react'

/**
 * The mark that stands before the name of a control that is on or pressed: a crisp check icon where it is on, and a
 * quiet empty ring of the same width where it is not, so that unselected pills keep balanced optical weight and toggling
 * never shifts a pill's width or place. It is hidden from assistive technology: the control says its state itself
 * (`aria-pressed`, `aria-checked`), and a state is never told by the shade alone.
 *
 * Every switch and every toggle button of the exhibitions' pieces writes it inside the control.
 *
 * @param props - Whether the control is on.
 * @returns The mark.
 *
 * @example
 * ```tsx
 * <button aria-pressed={isOn}><CheckMark isOn={isOn} />Blur</button>
 * ```
 */
export function CheckMark({ isOn }: { readonly isOn: boolean }): ReactElement {
  return isOn ? (
    <svg
      aria-hidden="true"
      className="mr-2 size-4 shrink-0"
      fill="none"
      height="16"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 16 16"
      width="16"
    >
      <path d="M3 8.5 6.5 12 13 4.5" />
    </svg>
  ) : (
    <svg
      aria-hidden="true"
      className="mr-2 size-4 shrink-0"
      fill="none"
      height="16"
      stroke="var(--fg-3)"
      strokeWidth="1.5"
      viewBox="0 0 16 16"
      width="16"
    >
      <circle cx="8" cy="8" r="4.5" />
    </svg>
  )
}
