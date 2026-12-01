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

test('finds a code with digits in it', () => {
  // Arrange
  const output = 'content/index.mdx BLUME_I18N_MISSING_LOCALE no such language'

  // Act
  const codes = diagnosticsIn(output)

  // Assert
  expect(codes).toEqual(['BLUME_I18N_MISSING_LOCALE'])
})

test('finds nothing in the report of a clean content', () => {
  // Arrange
  const output = '- 0 errors\n- 0 warnings\n[blume] No type errors.\n'

  // Act
  const codes = diagnosticsIn(output)

  // Assert
  expect(codes).toEqual([])
})

test('finds a code printed in bold yellow, as it is on a CI runner', () => {
  // Arrange
  const output =
    'content/index.mdx:3:1\n  \u001B[33m\u001B[1mBLUME_UNKNOWN_PROP\u001B[22m\u001B[39m no such property'

  // Act
  const codes = diagnosticsIn(output)

  // Assert
  expect(codes).toEqual(['BLUME_UNKNOWN_PROP'])
})

test('finds a warning that has no code: on a terminal, on a CI runner, and in colour', () => {
  // Arrange
  const outputs = [
    '[blume]  WARN  <Nothing> in content/index.mdx is no component.\n',
    '[start] [blume] Generating\n[warn] [blume] <Nothing> is no component.\n',
    '\u001B[90m[\u001B[90mblume\u001B[90m]\u001B[39m \u001B[43m WARN \u001B[49m <Nothing> is no component.\n',
  ]

  // Act
  const found = outputs.map((output) => diagnosticsIn(output))

  // Assert
  expect(found).toEqual([
    ['[blume]  WARN  <Nothing> in content/index.mdx is no component.'],
    ['[warn] [blume] <Nothing> is no component.'],
    ['[blume]  WARN  <Nothing> is no component.'],
  ])
})

test('finds the warnings and errors the type check counts, which leave its exit status at 0 and name no code, also in colour', () => {
  // Arrange
  const outputs = [
    'Result (5 files): \n- 0 errors\n- 1 warning\n- 0 hints\n',
    'Result (5 files): \n- 2 errors\n- 0 warnings\n- 0 hints\n',
    'Result (5 files): \n\u001B[2m-\u001B[22m \u001B[2m0 errors\u001B[22m\n\u001B[2m-\u001B[22m \u001B[1m\u001B[33m12 warnings\u001B[39m\u001B[22m\n\u001B[2m-\u001B[22m \u001B[2m0 hints\u001B[22m\n',
  ]

  // Act
  const found = outputs.map((output) => diagnosticsIn(output))

  // Assert
  expect(found).toEqual([['- 1 warning'], ['- 2 errors'], ['- 12 warnings']])
})

test('finds nothing in a type check that counts no error and no warning, however many hints it gives', () => {
  // Arrange
  const output = 'Result (5 files): \n- 0 errors\n- 0 warnings\n- 3 hints\n'

  // Act
  const found = diagnosticsIn(output)

  // Assert
  expect(found).toEqual([])
})

test('takes neither a note of the log nor a hint of the type checker for a warning', () => {
  // Arrange
  const output = [
    '[blume] ◐ Type-checking 5 page(s)',
    '[info] [blume] No type errors.',
    "specimens/escape-key.ts:32:11 - warning ts(6385): 'keyCode' is deprecated.",
    '- 0 warnings',
  ].join('\n')

  // Act
  const found = diagnosticsIn(output)

  // Assert
  expect(found).toEqual([])
})
