import { expect, test } from 'vitest'

import { diagnosticsIn } from './content-diagnostics.ts'

test('finds a warning that a strict check lets by: a code block in an unknown language', () => {
  // Arrange
  const output = [
    'content/atlas/components/drawer.mdx:78:1',
    "  BLUME_UNKNOWN_CODE_LANGUAGE `zzlang` isn't a language Blume can highlight.",
    '1 warning(s)',
    '- 0 errors',
  ].join('\n')

  // Act
  const codes = diagnosticsIn(output)

  // Assert
  expect(codes).toEqual(['BLUME_UNKNOWN_CODE_LANGUAGE'])
})

test('names each kind of diagnostic once, also where the report is in colour', () => {
  // Arrange
  const output =
    '\u001B[33mBLUME_UNKNOWN_PROP\u001B[39m one, BLUME_UNKNOWN_PROP two, BLUME_SVG_UNOPTIMIZED three'

  // Act
  const codes = diagnosticsIn(output)

  // Assert
  expect(codes).toEqual(['BLUME_UNKNOWN_PROP', 'BLUME_SVG_UNOPTIMIZED'])
})

test('finds nothing in the report of a clean content', () => {
  // Arrange
  const output = '- 0 errors\n- 0 warnings\n[blume] No type errors.\n'

  // Act
  const codes = diagnosticsIn(output)

  // Assert
  expect(codes).toEqual([])
})
