import { useEffect, useRef } from 'react'
import type { ComponentType, ReactElement } from 'react'

import { pressHiddenBoxesOnEnter } from './hidden-box-enter.ts'
import { passFocusFromGoneControls } from './press-focus.ts'
import { closeStatesOnReset } from './reset-states.ts'
import type { SpecimenProps } from './specimen-state.ts'
import { keepPressedSummariesInPlace } from './summary-place.ts'

/**
 * Makes a specimen of a fragment of markup: a component that puts the fragment on the page as it is written, with the
 * style block it may carry. A static specimen needs no logic, so its file is markup alone (`specimens/<folder>/<name>.html`);
 * the browser runs no script of a fragment put on a page this way, and the guard of the specimens' files refuses one
 * that holds a script element or an event-handler attribute. The rules the component adds are the host's, since the
 * markup cannot keep them: a press that takes its own control away hands the focus on ({@link passFocusFromGoneControls}),
 * a summary whose press folds an open section above it stays under the pointer ({@link keepPressedSummariesInPlace}),
 * a form's reset closes the states its buttons opened in popovers ({@link closeStatesOnReset}), and Enter presses a
 * hidden check box or radio as Space does, whatever its label draws ({@link pressHiddenBoxesOnEnter}).
 *
 * The registry of the specimen host calls it for each variant whose specimen is an `.html` file
 * ({@link specimenRegistrySource}), with the file's text, so that the host runs it as it runs a React specimen: in the
 * same frame, with the same messages to the stage.
 *
 * @param fragment - The file's text: markup, with an optional `<style>` block.
 * @returns The component the host renders; it has no state of its own and ignores the state it is started in.
 *
 * @example
 * ```tsx
 * const Dot = staticSpecimen('<span class="dot"></span><style>.dot { width: 8px; height: 8px; }</style>')
 * <Dot initialState="open" />
 * ```
 */
export function staticSpecimen(fragment: string): ComponentType<SpecimenProps> {
  /**
   * The fragment on the page, in a block that fills the specimen's window.
   *
   * @returns The block that holds the fragment.
   */
  function StaticSpecimen(): ReactElement {
    const blockRef = useRef<HTMLDivElement>(null)
    // A press that takes its own control away hands the focus on, from the block that holds the markup
    useEffect(() => {
      const block = blockRef.current
      // The block is on the page once the component has mounted
      if (block === null) {
        return undefined
      }
      const releaseFocus = passFocusFromGoneControls(block)
      // A summary whose press folds an open section above it stays under the pointer
      const releaseSummaries = keepPressedSummariesInPlace(block)
      // A Restore brings back every item that its form's buttons took away
      const releaseResets = closeStatesOnReset(block)
      // Enter presses a label drawn over a hidden check box or radio, as Space does
      const releaseEnter = pressHiddenBoxesOnEnter(block)
      return (): void => {
        releaseFocus()
        releaseSummaries()
        releaseResets()
        releaseEnter()
      }
    }, [])
    return (
      <div
        ref={blockRef}
        className="static-specimen"
        // The text of a file of this repository, which the guard holds to markup and styles
        dangerouslySetInnerHTML={{ __html: fragment }}
      />
    )
  }
  return StaticSpecimen
}
