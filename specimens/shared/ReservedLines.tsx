import type { ReactNode, ReactElement } from 'react'

/** What {@link ReservedLines} draws. */
interface ReservedLinesProps {
  /**
   * The lines the area can hold at most, each as every sentence that line can say: the area keeps the height of the
   * tallest sentence of each line, one line under another.
   */
  readonly lines: readonly (readonly string[])[]
  /** The live lines, drawn over the reserve from its top. */
  readonly children: ReactNode
}

/**
 * The area under a box where its error lines appear, with the room of every line it can hold kept from the start. The
 * live lines lie in one cell of a grid over an invisible copy of each sentence that can ever stand there (an icon's
 * width in front, as a live line has, and the words painted by `content`, so the page holds no second copy of a sentence
 * for a reader or a test to find), so the cell is as tall as the lines are at the width the page has now. A press that
 * brings an error line then moves nothing under it, above all not the button that was pressed
 * (`DESIGN.md`, "A press moves nothing under the pointer").
 *
 * {@link TableRow} draws one under the boxes of each row that has a required part, the browser validation bubble's
 * card one under its email box, and each row of the inline edit one in the place of its hint.
 *
 * @param props - The sentences each line can say, and the live lines.
 * @returns The area.
 *
 * @example
 * ```tsx
 * <ReservedLines lines={[['Error: Enter the town.']]}>{null}</ReservedLines>
 * ```
 */
export function ReservedLines({
  lines,
  children,
}: ReservedLinesProps): ReactElement {
  return (
    <div className="grid">
      <div
        aria-hidden="true"
        className="invisible col-start-1 row-start-1 grid gap-1.5"
      >
        {/* One line of the reserve for each line the area can hold; its sentences lie over each other */}
        {lines.map((sentences) => (
          <div className="grid" key={sentences.join('|')}>
            {sentences.map((sentence) => (
              <span
                className="col-start-1 row-start-1 ps-[1.375rem] text-sm [overflow-wrap:anywhere] before:content-[attr(data-sentence)]"
                data-sentence={sentence}
                key={sentence}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="col-start-1 row-start-1 self-start">{children}</div>
    </div>
  )
}
