import { expect, test } from 'vitest'

import { ReviewError } from '../lib/review-errors.ts'

import {
  reviewNotesOf,
  takeDownWrites,
  variantCheckedWrites,
  withCheckedVariant,
  withReviewNote,
  withVariantReview,
} from './review-writes.ts'

/** A variant's file as the project writes one: a key to a line, the status before the position. */
const PUSH_TEXT = [
  '{',
  '  "id": "drawer--push",',
  '  "entry": "drawer",',
  '  "siteKinds": ["product-app", "documentation"],',
  '  "status": "draft",',
  '  "position": 2',
  '}',
  '',
].join('\n')

test('the owner’s yes to a variant writes "checked" and the hash of what was looked at right under it, every other line of the file as it was', () => {
  // Arrange
  const text = PUSH_TEXT

  // Act
  const checked = withVariantReview(
    'variants/drawer/drawer--push.json',
    text,
    '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
  )

  // Assert
  expect(checked).toBe(
    [
      '{',
      '  "id": "drawer--push",',
      '  "entry": "drawer",',
      '  "siteKinds": ["product-app", "documentation"],',
      '  "status": "checked",',
      '  "reviewHash": "9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2",',
      '  "position": 2',
      '}',
      '',
    ].join('\n'),
  )
})

test('a second yes to the same variant changes nothing, and a yes after its text changed replaces the hash: the file never holds two', () => {
  // Arrange
  const afterTheFirstYes = withVariantReview(
    'variants/drawer/drawer--push.json',
    PUSH_TEXT,
    '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
  )

  // Act
  const afterTheSecondYes = withVariantReview(
    'variants/drawer/drawer--push.json',
    afterTheFirstYes,
    '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
  )
  const afterAReviewOfTheChangedVariant = withVariantReview(
    'variants/drawer/drawer--push.json',
    afterTheFirstYes,
    '4c0d6f0e3a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b',
  )

  // Assert
  expect(afterTheSecondYes).toBe(afterTheFirstYes)
  expect(afterAReviewOfTheChangedVariant).toBe(
    [
      '{',
      '  "id": "drawer--push",',
      '  "entry": "drawer",',
      '  "siteKinds": ["product-app", "documentation"],',
      '  "status": "checked",',
      '  "reviewHash": "4c0d6f0e3a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b",',
      '  "position": 2',
      '}',
      '',
    ].join('\n'),
  )
})

test('a variant taken down is a draft with no hash of a review, whether the hash stood between two keys or was the file’s last', () => {
  // Arrange
  const checkedInTheMiddle = withVariantReview(
    'variants/drawer/drawer--push.json',
    PUSH_TEXT,
    '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
  )
  const checkedAtTheEnd = [
    '{',
    '  "id": "drawer--push",',
    '  "status": "checked",',
    '  "reviewHash": "9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2"',
    '}',
    '',
  ].join('\n')

  // Act
  const drafts = [checkedInTheMiddle, checkedAtTheEnd].map((text) =>
    withVariantReview('variants/drawer/drawer--push.json', text, null),
  )

  // Assert
  expect(drafts).toEqual([
    PUSH_TEXT,
    ['{', '  "id": "drawer--push",', '  "status": "draft"', '}', ''].join('\n'),
  ])
})

test('a variant’s file written on one line is written anew when it is checked, two spaces deep, with the hash after the status, and stays as it is when nothing changes', () => {
  // Arrange
  const text = '{"status":"draft","id":"a"}'

  // Act
  const reviews = [
    withVariantReview(
      'variants/drawer/drawer--overlay.json',
      text,
      '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
    ),
    withVariantReview('variants/drawer/drawer--overlay.json', text, null),
  ]

  // Assert
  expect(reviews).toEqual([
    '{\n  "status": "checked",\n  "reviewHash": "9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2",\n  "id": "a"\n}\n',
    '{"status":"draft","id":"a"}',
  ])
})

test('refuses to review a variant’s file that does not say whether the variant is checked, naming the file', () => {
  // Arrange
  const texts = ['{}', '[]', 'null']

  // Act
  const failures = texts.map((text) => {
    try {
      return withVariantReview('variants/drawer/drawer--push.json', text, null)
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(failures).toEqual([
    'variants/drawer/drawer--push.json has no "status".',
    'variants/drawer/drawer--push.json has no "status".',
    'variants/drawer/drawer--push.json has no "status".',
  ])
})

test('a checked variant’s id goes on the list of checked variants once, the list on one line while it fits in 80 characters and one id to a line beyond', () => {
  // Arrange
  const lists = [
    '[]\n',
    '["drawer--overlay"]\n',
    '["drawer--overlay", "drawer--push"]\n',
    '["drawer--inline", "drawer--overlay", "modal--confirm", "tabs--underline"]\n',
  ]

  // Act
  const withPush = lists.map((text) => withCheckedVariant(text, 'drawer--push'))

  // Assert
  expect(withPush).toEqual([
    '["drawer--push"]\n',
    '["drawer--overlay", "drawer--push"]\n',
    '["drawer--overlay", "drawer--push"]\n',
    '[\n  "drawer--inline",\n  "drawer--overlay",\n  "modal--confirm",\n  "tabs--underline",\n  "drawer--push"\n]\n',
  ])
})

test('the owner’s yes to a variant writes two files: the variant’s, checked with its hash, and the list of checked variants with its id', () => {
  // Arrange
  const yes = {
    file: 'variants/drawer/drawer--push.json',
    text: '{\n  "status": "draft"\n}\n',
    id: 'drawer--push',
    reviewHash:
      '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
    checkedList: '[]\n',
  }

  // Act
  const writes = variantCheckedWrites(yes)

  // Assert
  expect(writes).toEqual([
    {
      file: 'variants/drawer/drawer--push.json',
      text: '{\n  "status": "checked",\n  "reviewHash": "9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2"\n}\n',
    },
    { file: 'content/checked-variants.json', text: '["drawer--push"]\n' },
  ])
})

test('a take-down writes the variant a draft and every published decision that compares it a draft, and leaves a decision that is a draft already alone', () => {
  // Arrange
  const takeDown = {
    variantId: 'drawer--push',
    variant: {
      file: 'variants/drawer/drawer--push.json',
      text: '{\n  "status": "checked",\n  "reviewHash": "9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2"\n}\n',
    },
    decisions: [
      {
        file: 'content/decisions/drawer-over-or-beside.mdx',
        text: '---\ndraft: false\n---\n',
        draft: false,
      },
      {
        file: 'content/decisions/drawer-or-page.mdx',
        text: '---\ndraft: true\n---\n',
        draft: true,
      },
    ],
  }

  // Act
  const writes = takeDownWrites(takeDown)

  // Assert
  expect(writes).toEqual([
    {
      file: 'variants/drawer/drawer--push.json',
      text: '{\n  "status": "draft"\n}\n',
    },
    {
      file: 'content/decisions/drawer-over-or-beside.mdx',
      text: '---\ndraft: true\n---\n',
    },
  ])
})

test('a take-down of a variant that does not exist, or of one that is a draft, writes nothing and says so with a code', () => {
  // Arrange
  const takeDowns = [
    { variantId: 'drawer--dimmed', variant: null, decisions: [] },
    {
      variantId: 'drawer--push',
      variant: {
        file: 'variants/drawer/drawer--push.json',
        text: '{\n  "status": "draft"\n}\n',
      },
      decisions: [],
    },
  ]

  // Act
  const failures = takeDowns.map((takeDown) => {
    try {
      return takeDownWrites(takeDown)
    } catch (error) {
      return error instanceof ReviewError ? error.message : null
    }
  })

  // Assert
  expect(failures).toEqual([
    'review: no variant "drawer--dimmed" exists: a variant id is the name of its file under variants/<entry-id>/. Nothing was changed. (DW2003) ERRORS.md#dw2003',
    'review: variants/drawer/drawer--push.json is a draft already: only a checked variant is on the public site. Nothing was changed. (DW2004) ERRORS.md#dw2004',
  ])
})

test('a no keeps the reason with the item it was given for, by the hash of what was looked at, and a yes takes the item’s note away', () => {
  // Arrange
  const note = {
    item: 'content/atlas/components/drawer.mdx, read[0]',
    day: '2026-12-03',
    why: 'The page asks to sign in.',
  }

  // Act
  const afterTheNo = withReviewNote(
    null,
    '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
    note,
  )
  const afterTheYes = withReviewNote(
    afterTheNo,
    '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
    null,
  )

  // Assert
  expect(afterTheNo).toBe(
    [
      '{',
      '  "9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2": {',
      '    "item": "content/atlas/components/drawer.mdx, read[0]",',
      '    "day": "2026-12-03",',
      '    "why": "The page asks to sign in."',
      '  }',
      '}',
      '',
    ].join('\n'),
  )
  expect(afterTheYes).toBe('{}\n')
})

test('reads the notes kept so far, none while the project has no file of them, and refuses a file that holds anything else', () => {
  // Arrange
  const kept =
    '{\n  "9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2": {\n    "item": "variants/drawer/drawer--push.json",\n    "day": "2026-12-03",\n    "why": ""\n  }\n}\n'

  // Act
  const notes = [reviewNotesOf(null), reviewNotesOf(kept)]
  const readAList = () => reviewNotesOf('["drawer--push"]')

  // Assert
  expect(notes).toEqual([
    {},
    {
      '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2': {
        item: 'variants/drawer/drawer--push.json',
        day: '2026-12-03',
        why: '',
      },
    },
  ])
  expect(readAList).toThrow()
})
