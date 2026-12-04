import type { ComponentType, ReactElement } from 'react'

import type { SpecimenProps } from './specimen-state.ts'

/**
 * Makes a specimen of a fragment of markup: a component that puts the fragment on the page as it is written, with the
 * style block it may carry. A static specimen needs no logic, so its file is markup alone (`specimens/<folder>/<name>.html`);
 * the browser runs no script of a fragment put on a page this way, and the guard of the specimens' files refuses one
 * that holds a script element or an event-handler attribute.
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
    return (
      <div
        className="static-specimen"
        // The text of a file of this repository, which the guard holds to markup and styles
        dangerouslySetInnerHTML={{ __html: fragment }}
      />
    )
  }
  return StaticSpecimen
}
