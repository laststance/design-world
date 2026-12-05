import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import {
  sectionLlmsDetails,
  sectionLlmsText,
  sectionsWithPages,
  writeSectionLlmsFiles,
} from './section-llms.ts'
import { SECTIONS } from './site.ts'
import type { Section } from './site.ts'

test('a section’s full file opens with the site and the section, then gives each page under its title and its address, the pages apart by a rule, as llms-full.txt does', () => {
  // Arrange
  const twins = [
    {
      address: '/atlas',
      markdown:
        '---\ntitle: Atlas\nhidden: true\ndescription: The patterns of interface design.\n---\n\nThese are the areas with entries so far.\n\n- [Components](/atlas/components): 1 entry\n',
    },
    {
      address: '/atlas/components/drawer',
      markdown:
        '---\ntitle: "Drawer: over or beside?"\n---\n\nA drawer is a panel anchored to an edge of the screen.\n',
    },
  ]

  // Act
  const text = sectionLlmsText({ label: 'Atlas', path: '/atlas' }, twins)

  // Assert
  expect(text).toBe(
    [
      '# Design World: Atlas',
      '',
      '> Every page of the Atlas of Design World in one file. The whole site is at /llms-full.txt.',
      '',
      '# Atlas',
      'Source: /atlas',
      '',
      'These are the areas with entries so far.',
      '',
      '- [Components](/atlas/components): 1 entry',
      '',
      '---',
      '',
      '# Drawer: over or beside?',
      'Source: /atlas/components/drawer',
      '',
      'A drawer is a panel anchored to an edge of the screen.',
      '',
    ].join('\n'),
  )
})

test('a build gets a full file for each section that has pages, at <section>/llms-full.txt, with the section’s pages in the order of their addresses, and none for a section without a page', () => {
  // Arrange
  const output = mkdtempSync(join(tmpdir(), 'design-world-section-llms-'))
  onTestFinished(() => {
    rmSync(output, { recursive: true })
  })
  mkdirSync(join(output, 'atlas/components'), { recursive: true })
  writeFileSync(
    join(output, 'index.md'),
    '---\ntitle: Design World\n---\n\nThe home page.\n',
  )
  writeFileSync(
    join(output, 'licence.md'),
    '---\ntitle: Licence\n---\n\nThe licences.\n',
  )
  writeFileSync(
    join(output, 'atlas.md'),
    '---\ntitle: Atlas\n---\n\nThe areas.\n',
  )
  writeFileSync(
    join(output, 'atlas/components.md'),
    '---\ntitle: Components\n---\n\nThe entries.\n',
  )
  writeFileSync(
    join(output, 'atlas/components/drawer.md'),
    '---\ntitle: Drawer\n---\n\nA drawer is a panel.\n',
  )
  writeFileSync(join(output, 'atlas/components/drawer.mdx'), 'not a twin')

  // Act
  const written = writeSectionLlmsFiles(output, [
    { label: 'Decisions', path: '/decisions' },
    { label: 'Atlas', path: '/atlas' },
  ])

  // Assert
  expect(written).toEqual(['atlas/llms-full.txt'])
  expect(existsSync(join(output, 'decisions/llms-full.txt'))).toBe(false)
  expect(readFileSync(join(output, 'atlas/llms-full.txt'), 'utf8')).toBe(
    [
      '# Design World: Atlas',
      '',
      '> Every page of the Atlas of Design World in one file. The whole site is at /llms-full.txt.',
      '',
      '# Atlas',
      'Source: /atlas',
      '',
      'The areas.',
      '',
      '---',
      '',
      '# Components',
      'Source: /atlas/components',
      '',
      'The entries.',
      '',
      '---',
      '',
      '# Drawer',
      'Source: /atlas/components/drawer',
      '',
      'A drawer is a panel.',
      '',
    ].join('\n'),
  )
})

test('llms.txt is told where each live section’s full file is, in one sentence, and nothing while no section is live', () => {
  // Arrange
  const live: Section[][] = [
    [],
    [{ label: 'Atlas', path: '/atlas' }],
    [
      { label: 'Decisions', path: '/decisions' },
      { label: 'Atlas', path: '/atlas' },
    ],
  ]

  // Act
  const details = live.map((sections) => sectionLlmsDetails(sections))

  // Assert
  expect(details).toEqual([
    undefined,
    'Each section also has every page of its own in one file: Atlas at /atlas/llms-full.txt.',
    'Each section also has every page of its own in one file: Decisions at /decisions/llms-full.txt, Atlas at /atlas/llms-full.txt.',
  ])
})

test('llms.txt names the file of every section that has a page below it, also a section the site does not link yet, in the order of the sections', () => {
  // Arrange
  const pageAddresses = [
    '/decisions/drawer-over-or-beside',
    '/atlas/components/drawer',
  ]

  // Act
  const named = sectionsWithPages(SECTIONS, pageAddresses).map(
    (section) => section.label,
  )

  // Assert
  expect(named).toEqual(['Decisions', 'Atlas'])
})

test('llms.txt names no section file while no page stands below a section: the address of a section itself is no page of it', () => {
  // Arrange
  const pageAddresses = ['/atlas', '/licence']

  // Act
  const named = sectionsWithPages(SECTIONS, pageAddresses)

  // Assert
  expect(named).toEqual([])
})

test('a build writes no full file for a section that is one page of its own: the page at the section’s address is no page below it, and llms.txt would not name the file', () => {
  // Arrange
  const output = mkdtempSync(join(tmpdir(), 'design-world-section-llms-'))
  onTestFinished(() => {
    rmSync(output, { recursive: true })
  })
  mkdirSync(join(output, 'about'), { recursive: true })
  writeFileSync(
    join(output, 'about.md'),
    '---\ntitle: Principles\n---\n\nWhat the site is for.\n',
  )

  // Act
  const written = writeSectionLlmsFiles(output, [
    { label: 'About', path: '/about' },
  ])

  // Assert
  expect(written).toEqual([])
  expect(existsSync(join(output, 'about/llms-full.txt'))).toBe(false)
})
