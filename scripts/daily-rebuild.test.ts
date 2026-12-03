import { expect, test } from 'vitest'

import { rebuildRequest } from './daily-rebuild.ts'

test('with the project’s deploy hook the daily rebuild asks Vercel for a new production build at that address', () => {
  // Arrange
  const hook = 'https://api.vercel.com/v1/integrations/deploy/prj_AbC123/dEf456'

  // Act
  const request = rebuildRequest(hook)

  // Assert
  expect(request).toEqual({
    kind: 'ask',
    address: 'https://api.vercel.com/v1/integrations/deploy/prj_AbC123/dEf456',
  })
})

test('without a deploy hook the daily rebuild asks nobody and says what stays stale, and how to set the hook', () => {
  // Arrange
  const hooks = [undefined, '', '   ']

  // Act
  const requests = hooks.map((hook) => rebuildRequest(hook))

  // Assert
  expect(requests).toEqual([
    {
      kind: 'no-hook',
      notice:
        'No deploy hook is set, so no rebuild was asked for: the states of the sources on the site stay as of the last merge to main. Make a deploy hook for the branch main in the Vercel project (Settings, Git, Deploy Hooks) and keep its address as the repository secret VERCEL_DEPLOY_HOOK.',
    },
    {
      kind: 'no-hook',
      notice:
        'No deploy hook is set, so no rebuild was asked for: the states of the sources on the site stay as of the last merge to main. Make a deploy hook for the branch main in the Vercel project (Settings, Git, Deploy Hooks) and keep its address as the repository secret VERCEL_DEPLOY_HOOK.',
    },
    {
      kind: 'no-hook',
      notice:
        'No deploy hook is set, so no rebuild was asked for: the states of the sources on the site stay as of the last merge to main. Make a deploy hook for the branch main in the Vercel project (Settings, Git, Deploy Hooks) and keep its address as the repository secret VERCEL_DEPLOY_HOOK.',
    },
  ])
})

test('an address that is no deploy hook of Vercel is refused before anything is sent to it, and the error does not repeat the secret', () => {
  // Arrange
  const hooks = [
    'https://example.org/v1/integrations/deploy/prj_AbC123/dEf456',
    'http://api.vercel.com/v1/integrations/deploy/prj_AbC123/dEf456',
    'https://api.vercel.com/v1/projects',
  ]

  // Act
  const failures = hooks.map((hook) => {
    try {
      return rebuildRequest(hook)
    } catch (error) {
      return error instanceof Error ? error.message : null
    }
  })

  // Assert
  expect(failures).toEqual([
    'The secret VERCEL_DEPLOY_HOOK is no deploy hook of Vercel (https://api.vercel.com/v1/integrations/deploy/…): nothing was sent to it.',
    'The secret VERCEL_DEPLOY_HOOK is no deploy hook of Vercel (https://api.vercel.com/v1/integrations/deploy/…): nothing was sent to it.',
    'The secret VERCEL_DEPLOY_HOOK is no deploy hook of Vercel (https://api.vercel.com/v1/integrations/deploy/…): nothing was sent to it.',
  ])
})
