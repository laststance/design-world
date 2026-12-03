import { expect, test } from 'vitest'

import { useReviewHash, variantReviewHash } from './review-hash.ts'

test('the hash of a reviewed link is one of its address and what to look for there: the same for the same two, 64 characters of 0-9 and a-f', () => {
  // Arrange
  const use = {
    url: 'https://m3.material.io/components/side-sheets/overview',
    lookFor: 'the difference between a standard and a modal side sheet',
  }

  // Act
  const hashes = [useReviewHash(use), useReviewHash({ ...use })]

  // Assert
  expect(hashes).toEqual([
    '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
    '9be1f1f9400f979066147032f1e392712621b58fbee8bfb02b5b7c48e76c27b2',
  ])
})

test('a link reviewed at one address or for one thing is another link once either changes, and a title or a publisher corrected since changes nothing', () => {
  // Arrange
  const reviewed = {
    url: 'https://m3.material.io/components/side-sheets/overview',
    lookFor: 'the difference between a standard and a modal side sheet',
  }
  const reviewedHash = useReviewHash(reviewed)
  const asItsFileReadsNow = {
    ...reviewed,
    title: 'Side sheets',
    publisher: 'Google',
  }

  // Act
  const stillHolds = [
    useReviewHash({
      ...reviewed,
      url: 'https://m3.material.io/components/side-sheets/guidelines',
    }),
    useReviewHash({ ...reviewed, lookFor: 'when a side sheet is modal' }),
    useReviewHash(asItsFileReadsNow),
  ].map((hash) => hash === reviewedHash)

  // Assert
  expect(stillHolds).toEqual([false, false, true])
})

test('the hash of a reviewed variant is one of its own text and its own code: a word of its Prompt or a line of its specimen changed since makes it another', () => {
  // Arrange
  const data = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays usable while one row is edited.',
    prompt: 'Open the details in a drawer that pushes the list narrower.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  }
  const code = 'export default function Push() {\n  return null\n}\n'
  const reviewedHash = variantReviewHash({ data, code })

  // Act
  const stillHolds = [
    variantReviewHash({ data: { ...data }, code }),
    variantReviewHash({
      data: {
        ...data,
        prompt: 'Open the details in a drawer beside the list.',
      },
      code,
    }),
    variantReviewHash({ data, code: `${code}// a line more\n` }),
  ].map((hash) => hash === reviewedHash)

  // Assert
  expect(stillHolds).toEqual([true, false, false])
})

test('what a review itself writes, and where a variant stands among the others, are no part of what was reviewed: the status, the hash and the position leave a variant’s hash as it was', () => {
  // Arrange
  const data = {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    prompt: 'Open the details in a drawer that pushes the list narrower.',
    status: 'draft',
  }
  const code = 'export default function Push() {\n  return null\n}\n'
  const reviewedHash = variantReviewHash({ data, code })

  // Act
  const stillHolds = [
    variantReviewHash({ data: { ...data, status: 'checked' }, code }),
    variantReviewHash({
      data: { ...data, status: 'checked', reviewHash: reviewedHash },
      code,
    }),
    variantReviewHash({ data: { ...data, position: 2 }, code }),
    variantReviewHash({
      data: {
        title: 'Push',
        id: 'drawer--push',
        entry: 'drawer',
        prompt: data.prompt,
        status: 'draft',
      },
      code,
    }),
  ].map((hash) => hash === reviewedHash)

  // Assert
  expect(stillHolds).toEqual([true, true, true, true])
})
