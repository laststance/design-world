import type { ReactElement, ReactNode } from 'react'

import {
  FORM_BUTTON_INSIDE_CLASS,
  FORM_PRIMARY_BUTTON_CLASS,
  FORM_SECONDARY_BUTTON_CLASS,
} from './form-button-class-names.ts'

/** What {@link FormButton} draws. */
interface FormButtonProps {
  /** The words (or words and an icon) on the button. */
  readonly children: ReactNode
  /** Whether the button is the form's main action (the light one) or a quiet one. */
  readonly variant: 'primary' | 'secondary'
  /** What the button does in a form: it sends it, or it does nothing of its own; a plain button by default. */
  readonly type?: 'button' | 'submit'
  /** Whether the button is dim and takes no press and no focus; not by default. */
  readonly disabled?: boolean
  /** Called on a press. */
  readonly onClick?: () => void
  /** Why a press scrolls the page or moves focus to a far place; omitted for buttons that leave the page still. */
  readonly scrollsByDesign?: string
}

/**
 * A button of the found-design form specimens: 40 px with a mouse, 44 px on a touch screen, a shade under the press that
 * every reader sees and a give of the words inside it where motion is welcome. The words sit in their own span so that
 * the give moves them and never the button.
 *
 * The password checklist, the per-field limits, the browser validation bubble and the table form draw their buttons
 * with it.
 *
 * @param props - The words, the variant, the type, whether it is disabled and the press handler.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <FormButton type="submit" variant="primary">Send</FormButton>
 * ```
 */
export function FormButton({
  children,
  variant,
  type = 'button',
  disabled = false,
  onClick,
  scrollsByDesign,
}: FormButtonProps): ReactElement {
  return (
    <button
      className={
        variant === 'primary'
          ? FORM_PRIMARY_BUTTON_CLASS
          : FORM_SECONDARY_BUTTON_CLASS
      }
      data-scrolls-by-design={scrollsByDesign}
      disabled={disabled}
      onClick={onClick}
      type={type}
    >
      <span className={FORM_BUTTON_INSIDE_CLASS}>{children}</span>
    </button>
  )
}
