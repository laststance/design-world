import type { ReactElement } from 'react'

/**
 * The mark that stands before the name of a control that is on or pressed: a check where it is on, and a space of the
 * same width where it is not, so that the names of a row of controls line up whichever is on. It is hidden from
 * assistive technology: the control says its state itself (`aria-pressed`, `aria-checked`), and a state is never told
 * by the shade alone.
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
  return (
    <span aria-hidden="true" className="mr-2 inline-block w-4">
      {isOn ? '✓' : ''}
    </span>
  )
}
