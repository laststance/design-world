import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { loadCatalog, shownPages } from './catalog.ts'
import {
  formatPagesReport,
  loweredPageQuestions,
  NON_ENTRY_PAGE_KINDS,
  parsePageQuestions,
} from './search-pages-set.ts'

test('refuses a page question file with repeated ids or repeated page addresses', () => {
  // Arrange
  const repeatedId = [
    { id: 'pg-001', kind: 'about', question: 'one', page: '/about' },
    { id: 'pg-001', kind: 'about', question: 'two', page: '/agents' },
  ]
  const repeatedPage = [
    { id: 'pg-001', kind: 'about', question: 'one', page: '/about' },
    { id: 'pg-002', kind: 'about', question: 'two', page: '/about' },
  ]

  // Act
  const parseId = () => parsePageQuestions(repeatedId)
  const parsePage = () => parsePageQuestions(repeatedPage)

  // Assert
  expect(parseId).toThrow('A page question id is used twice.')
  expect(parsePage).toThrow('A page address is tested twice.')
})

test('flags a non-entry page that moved to a lower place or disappeared when the meaning layer ran, and accepts pages that held or rose', () => {
  // Arrange
  const questions = parsePageQuestions([
    { id: 'pg-001', kind: 'about', question: 'principles', page: '/about' },
    {
      id: 'pg-002',
      kind: 'pick',
      question: 'data tables',
      page: '/galleries/picks/data-tables',
    },
    {
      id: 'pg-003',
      kind: 'system',
      question: 'liquid glass',
      page: '/systems/liquid-glass',
    },
  ])
  const words = [
    ['/atlas/components/button', '/about'],
    ['/galleries/picks/data-tables', '/atlas/components/table'],
    ['/systems/liquid-glass'],
  ]
  const meaningGood = [
    ['/about', '/atlas/components/button'],
    ['/galleries/picks/data-tables', '/atlas/components/table'],
    ['/systems/liquid-glass'],
  ]
  const meaningDropped = [
    ['/about', '/atlas/components/button'],
    ['/atlas/components/table', '/galleries/picks/data-tables'],
    ['/atlas/styles/glassmorphism'],
  ]

  // Act
  const ok = loweredPageQuestions(questions, words, meaningGood)
  const dropped = loweredPageQuestions(questions, words, meaningDropped)
  const okReport = formatPagesReport(questions, words, meaningGood)
  const failReport = formatPagesReport(questions, words, meaningDropped)

  // Assert
  expect(ok).toEqual([])
  expect(dropped.map((item) => item.id)).toEqual(['pg-002', 'pg-003'])
  expect(okReport).toBe(
    'All 3 non-entry pages held or rose with the meaning layer (0 lowered).',
  )
  expect(failReport).toContain('2 of 3 non-entry pages dropped')
  expect(failReport).toContain(
    'pg-002 [place 1 -> place 2] /galleries/picks/data-tables',
  )
  expect(failReport).toContain(
    'pg-003 [place 1 -> not found] /systems/liquid-glass',
  )
})

test('covers every kind of non-entry page in lib/search-pages-questions.json, and every address names a published non-entry page', () => {
  // Arrange
  const catalog = loadCatalog()
  const publishedPages = new Set(
    shownPages(catalog).map((page) => page.address),
  )
  const questions = parsePageQuestions(
    JSON.parse(
      readFileSync(
        new URL('./search-pages-questions.json', import.meta.url),
        'utf8',
      ),
    ),
  )

  // Act
  const coveredKinds = new Set(questions.map((question) => question.kind))
  const missingKinds = NON_ENTRY_PAGE_KINDS.filter(
    (kind) => !coveredKinds.has(kind),
  )
  const unknownPages = questions
    .filter((question) => !publishedPages.has(question.page))
    .map((question) => `${question.id}:${question.page}`)

  // Assert
  expect(missingKinds).toEqual([])
  expect(unknownPages).toEqual([])
  expect(questions.length).toBeGreaterThanOrEqual(NON_ENTRY_PAGE_KINDS.length)
})
