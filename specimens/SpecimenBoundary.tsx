import { Component } from 'react'
import type { ReactNode } from 'react'

/** What {@link SpecimenBoundary} guards. */
interface SpecimenBoundaryProps {
  /** The specimen, with the part that connects it to its stage. */
  readonly children: ReactNode
}

/** Whether what a {@link SpecimenBoundary} guards has failed. */
interface SpecimenBoundaryState {
  readonly hasFailed: boolean
}

/**
 * Says so on the page when a specimen cannot load (its code did not arrive) or fails while it renders: a page in a tab
 * of its own would otherwise be empty, with nothing to tell the reader why. A failed specimen never reports ready, so
 * on the stage the still stays, with "Could not load".
 *
 * The specimen host renders it around the specimen. React has boundaries of this kind as classes only.
 *
 * @example
 * ```tsx
 * <SpecimenBoundary><Specimen initialState="open" /></SpecimenBoundary>
 * ```
 */
export class SpecimenBoundary extends Component<
  SpecimenBoundaryProps,
  SpecimenBoundaryState
> {
  override readonly state: SpecimenBoundaryState = { hasFailed: false }

  /**
   * Remembers that the specimen failed. React calls it when anything inside throws.
   *
   * @returns The state from then on.
   */
  static getDerivedStateFromError(): SpecimenBoundaryState {
    return { hasFailed: true }
  }

  /**
   * Shows the specimen, or the words that stand in for one that failed. React calls it at every render.
   *
   * @returns What the page shows.
   */
  override render(): ReactNode {
    return this.state.hasFailed ? (
      <p className="p-6 text-neutral-100" role="alert">
        This specimen could not load. Load the page again to try once more.
      </p>
    ) : (
      this.props.children
    )
  }
}
