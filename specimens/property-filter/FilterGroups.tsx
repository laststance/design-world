import { Accordion } from '@base-ui/react/accordion'
import type { ReactElement } from 'react'

import {
  DISCLOSURE_ARROW_CLASS,
  DISCLOSURE_CLASS,
  FIELDS_CLASS,
  GROUP_CLASS,
  GROUP_TITLE_CLASS,
} from './class-names.ts'
import {
  FIELDS,
  isSectionId,
  SECTION_IDS,
  SECTION_TITLES,
} from './filter-fields.ts'
import type { FieldName, FormValues, SectionId } from './filter-fields.ts'
import { countInSection } from './filter-form.ts'
import type { Chip, Problem } from './filter-form.ts'
import { FilterField } from './FilterField.tsx'

/** What {@link FilterGroups} draws. */
interface FilterGroupsProps {
  /** What the form's inputs hold. */
  readonly form: FormValues
  /** The fields that could not be applied, each with its sentence. */
  readonly problems: readonly Problem[]
  /** The applied filters, which a phone's disclosure counts for each group. */
  readonly chips: readonly Chip[]
  /** The groups that are open on a phone. */
  readonly open: readonly SectionId[]
  /** Whether the screen is narrower than a tablet, where the groups are disclosures instead of open sections. */
  readonly isNarrow: boolean
  /** Called with the field's name and its new text on every change. */
  readonly onChange: (name: FieldName, value: string) => void
  /** Called with the groups that are open after a disclosure is pressed. */
  readonly onOpenChange: (open: readonly SectionId[]) => void
}

/**
 * The arrow of a group's disclosure, which turns when the group opens.
 *
 * @returns The arrow's picture, hidden from assistive technology.
 */
function Arrow(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={DISCLOSURE_ARROW_CLASS}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 16 16"
    >
      <path d="M3 6l5 5 5-5" />
    </svg>
  )
}

/**
 * The fields of one group.
 *
 * @param props - The group's id and what {@link FilterGroups} was given.
 * @returns The fields in a grid.
 */
function GroupFields({
  section,
  form,
  problems,
  onChange,
}: Pick<FilterGroupsProps, 'form' | 'problems' | 'onChange'> & {
  readonly section: SectionId
}): ReactElement {
  return (
    <div className={FIELDS_CLASS}>
      {FIELDS.filter((spec) => spec.section === section).map((spec) => (
        <FilterField
          key={spec.name}
          onChange={onChange}
          problem={
            problems.find((problem) => problem.field === spec.name)?.message
          }
          spec={spec}
          value={form[spec.name]}
        />
      ))}
    </div>
  )
}

/**
 * The form's fields in their four groups. On a screen as wide as a tablet each group is an open section with its
 * title as a heading. On a phone each group is a disclosure: a button whose `aria-expanded` says whether its fields
 * are shown, with the number of filters applied in the group beside its title, so that a closed group still says what
 * it holds.
 *
 * The specimen draws it beside the results.
 *
 * @param props - The form, its problems, the chips, the open groups and the handlers.
 * @returns The groups.
 *
 * @example
 * ```tsx
 * <FilterGroups chips={chips} form={form} isNarrow={false} onChange={change} onOpenChange={open} open={[]} problems={[]} />
 * ```
 */
export function FilterGroups(props: FilterGroupsProps): ReactElement {
  const { chips, isNarrow, onOpenChange, open } = props
  // A tablet and wider have room for every group open, so there is nothing to disclose
  if (!isNarrow) {
    return (
      <div className="flex flex-col gap-4">
        {SECTION_IDS.map((section) => (
          <section
            aria-labelledby={`group-${section}`}
            className={GROUP_CLASS}
            key={section}
          >
            <h3 className={GROUP_TITLE_CLASS} id={`group-${section}`}>
              {SECTION_TITLES[section]}
            </h3>
            <GroupFields {...props} section={section} />
          </section>
        ))}
      </div>
    )
  }
  return (
    <Accordion.Root
      className="flex flex-col gap-3"
      multiple
      onValueChange={(next) => {
        onOpenChange(next.filter(isSectionId))
      }}
      value={[...open]}
    >
      {SECTION_IDS.map((section) => (
        <Accordion.Item className={GROUP_CLASS} key={section} value={section}>
          <Accordion.Header className="m-0">
            <Accordion.Trigger className={DISCLOSURE_CLASS}>
              <span>{SECTION_TITLES[section]}</span>
              <span className="flex items-center gap-3 text-sm font-normal text-neutral-300">
                {countInSection(chips, section)} applied
                <Arrow />
              </span>
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel>
            <GroupFields {...props} section={section} />
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  )
}
