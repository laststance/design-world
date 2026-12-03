import { expect, test } from 'vitest'

import {
  previewAddress,
  previewProblems,
  productionProblems,
} from './live-site.ts'
import type { LiveAnswer } from './live-site.ts'

/** What the production site answers for its home page while all is well. */
const HOME: LiveAnswer = {
  status: 200,
  location: null,
  policy: null,
  body: '<!doctype html><html lang="en"><head><title>Design World</title></head><body></body></html>',
}

/** What the production site answers for a specimen page nobody has published: the 404 page, with the frame rule. */
const SPECIMEN: LiveAnswer = {
  status: 404,
  location: null,
  policy: "frame-ancestors 'self'",
  body: '<title>Page not found - Design World</title>',
}

test('a production site that answers its home page and its licence page, has no page at an address nobody wrote, and lets the site alone frame a specimen page has no problem', () => {
  // Arrange
  const answers = {
    home: HOME,
    licence: { ...HOME, body: '<title>Licence - Design World</title>' },
    missing: { ...HOME, status: 404 },
    specimen: SPECIMEN,
  }

  // Act
  const problems = productionProblems(answers)

  // Assert
  expect(problems).toEqual([])
})

test('a production site that is down, serves another site, answers a missing page with 200, or sends a specimen page without the frame rule is reported, each with what it answered', () => {
  // Arrange
  const answers = {
    home: { ...HOME, status: 500 },
    licence: { ...HOME, body: '<title>Another site</title>' },
    missing: HOME,
    specimen: { ...SPECIMEN, policy: null },
  }

  // Act
  const problems = productionProblems(answers)

  // Assert
  expect(problems).toEqual([
    'The home page answered 500, not 200 with the title "Design World".',
    'The licence page answered 200 without the title "Licence - Design World".',
    'An address nobody wrote answered 200, not 404.',
    "A specimen page came without `frame-ancestors 'self'` in its Content-Security-Policy (it had none): the stage would be blank, or another site could frame the specimen.",
  ])
})

test('a preview that sends a reader without a sign-in to Vercel’s sign-in has no problem, and one that answers with the site itself is reported: a preview is for the owner’s team alone', () => {
  // Arrange
  const address =
    'https://design-world-git-feat-step-6-milestone-one-laststance.vercel.app/'
  const answers: LiveAnswer[] = [
    {
      status: 302,
      location:
        'https://vercel.com/sso-api?url=https%3A%2F%2Fdesign-world-git-feat-step-6-milestone-one-laststance.vercel.app%2F&nonce=2653eb5d',
      policy: null,
      body: 'Protected by Vercel Authentication',
    },
    {
      status: 401,
      location: null,
      policy: null,
      body: 'Authentication Required',
    },
    HOME,
    { status: 302, location: 'https://example.org/', policy: null, body: '' },
  ]

  // Act
  const problems = answers.map((answer) => previewProblems(address, answer))

  // Assert
  expect(problems).toEqual([
    [],
    [],
    [
      'https://design-world-git-feat-step-6-milestone-one-laststance.vercel.app/ answered 200 to a reader who is not signed in: a preview is for the owner’s Vercel team alone. Turn on Vercel Authentication for the project’s previews (Settings, Deployment Protection).',
    ],
    [
      'https://design-world-git-feat-step-6-milestone-one-laststance.vercel.app/ answered 302 to https://example.org/ to a reader who is not signed in: a preview is for the owner’s Vercel team alone. Turn on Vercel Authentication for the project’s previews (Settings, Deployment Protection).',
    ],
  ])
})

test('the preview of a branch is at the address Vercel gives the branch: its name in lowercase, every other character a hyphen, between the project and the team', () => {
  // Arrange
  const branches = ['feat/step-6-milestone-one', 'Fix_The.Header', 'main']

  // Act
  const addresses = branches.map((branch) => previewAddress(branch))

  // Assert
  expect(addresses).toEqual([
    'https://design-world-git-feat-step-6-milestone-one-laststance.vercel.app/',
    'https://design-world-git-fix-the-header-laststance.vercel.app/',
    'https://design-world-git-main-laststance.vercel.app/',
  ])
})
