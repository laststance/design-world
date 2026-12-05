import { expect, test } from 'vitest'

import {
  clamp,
  contrastRatio,
  fieldValueText,
  gradeOf,
  hsvToRgb,
  hueName,
  hueValueText,
  parseHex,
  readableTextOn,
  rgbToHex,
  rgbToHsv,
  shareOfBox,
} from './color-model.ts'

test('the pure red, green and blue of the wheel come out as their channels', () => {
  // Arrange
  const hues = [0, 120, 240]

  // Act
  const colours = hues.map((hue) =>
    rgbToHex(hsvToRgb({ hue, saturation: 100, value: 100 })),
  )

  // Assert
  expect(colours).toEqual(['#ff0000', '#00ff00', '#0000ff'])
})

test('the hue of 360 degrees is the same colour as 0, and zero brightness is black whatever the hue', () => {
  // Arrange
  const full = { hue: 360, saturation: 100, value: 100 }
  const dark = { hue: 200, saturation: 80, value: 0 }

  // Act
  const results = [rgbToHex(hsvToRgb(full)), rgbToHex(hsvToRgb(dark))]

  // Assert
  expect(results).toEqual(['#ff0000', '#000000'])
})

test('hue, saturation and brightness of a mid blue make its hex', () => {
  // Arrange
  const blue = { hue: 210, saturation: 78, value: 85 }

  // Act
  const hex = rgbToHex(hsvToRgb(blue))

  // Assert
  expect(hex).toBe('#3084d9')
})

test('every hex a reader can type comes back as the same hex after it is turned into hue, saturation and brightness', () => {
  // Arrange
  const hexes = [
    '#2f7ed8',
    '#3084d9',
    '#e69f00',
    '#56b4e9',
    '#009e73',
    '#f0e442',
    '#0072b2',
    '#d55e00',
    '#cc79a7',
    '#475569',
    '#ffffff',
    '#000000',
    '#808080',
    '#fe0001',
  ]

  // Act
  const back = hexes.map((hex) => {
    const rgb = parseHex(hex)
    return rgb === null ? null : rgbToHex(hsvToRgb(rgbToHsv(rgb, 0)))
  })

  // Assert
  expect(back).toEqual(hexes)
})

test('a grey keeps the hue the slider had, so that typing grey does not throw the slider to red', () => {
  // Arrange
  const grey = { red: 128, green: 128, blue: 128 }

  // Act
  const colour = rgbToHsv(grey, 210)

  // Assert
  expect(colour.hue).toBe(210)
  expect(colour.saturation).toBe(0)
  expect(colour.value).toBeCloseTo(50.2, 1)
})

test('black has no saturation and white has full brightness, and both keep the fallback hue', () => {
  // Arrange
  const black = { red: 0, green: 0, blue: 0 }
  const white = { red: 255, green: 255, blue: 255 }

  // Act
  const results = [rgbToHsv(black, 40), rgbToHsv(white, 40)]

  // Assert
  expect(results).toEqual([
    { hue: 40, saturation: 0, value: 0 },
    { hue: 40, saturation: 0, value: 100 },
  ])
})

test('hex is read with or without the hash, in either case, short or whole, with spaces round it', () => {
  // Arrange
  const texts = ['#2F7ED8', '2f7ed8', ' #E69 ', 'abc']

  // Act
  const colours = texts.map((text) => {
    const rgb = parseHex(text)
    return rgb === null ? null : rgbToHex(rgb)
  })

  // Assert
  expect(colours).toEqual(['#2f7ed8', '#2f7ed8', '#ee6699', '#aabbcc'])
})

test('text that is not a hex colour is refused: wrong length, a letter past f, a second hash or nothing', () => {
  // Arrange
  const texts = ['', '#12', '#12345', '#1234567', '#ggg', '##abc', 'blue']

  // Act
  const results = texts.map((text) => parseHex(text))

  // Assert
  expect(results).toEqual([null, null, null, null, null, null, null])
})

test('black on white is 21 to 1 and a colour on itself is 1 to 1, whichever colour is asked first', () => {
  // Arrange
  const black = { red: 0, green: 0, blue: 0 }
  const white = { red: 255, green: 255, blue: 255 }

  // Act
  const results = [
    contrastRatio(black, white),
    contrastRatio(white, black),
    contrastRatio(white, white),
  ]

  // Assert
  expect(results).toEqual([21, 21, 1])
})

test('a mid blue reads 4.1 to 1 against white and 5.1 to 1 against black', () => {
  // Arrange
  const blue = parseHex('#2f7ed8')
  const white = { red: 255, green: 255, blue: 255 }
  const black = { red: 0, green: 0, blue: 0 }

  // Act
  const results =
    blue === null
      ? []
      : [contrastRatio(blue, white), contrastRatio(blue, black)].map(
          (ratio) => Math.round(ratio * 10) / 10,
        )

  // Assert
  expect(results).toEqual([4.1, 5.1])
})

test('a ratio is graded from the number the note shows: 4.5 passes, 3 reads for large text only, below fails', () => {
  // Arrange
  const ratios = [21, 4.5, 4.46, 3, 2.96, 1]

  // Act
  const grades = ratios.map((ratio) => gradeOf(ratio))

  // Assert
  expect(grades).toEqual([
    'Passes AA',
    'Passes AA',
    'Passes AA',
    'Large text only',
    'Large text only',
    'Fails',
  ])
})

test('hues are named by the slice of the wheel they stand in, and the circle closes at red', () => {
  // Arrange
  const hues = [0, 30, 60, 120, 180, 210, 270, 320, 350, 360, -10]

  // Act
  const names = hues.map((hue) => hueName(hue))

  // Assert
  expect(names).toEqual([
    'red',
    'orange',
    'yellow',
    'green',
    'cyan',
    'blue',
    'purple',
    'pink',
    'red',
    'red',
    'red',
  ])
})

test('the words for assistive technology name each number with its unit', () => {
  // Arrange
  const colour = { hue: 210, saturation: 45, value: 80 }

  // Act
  const words = [fieldValueText(colour), hueValueText(colour.hue)]

  // Assert
  expect(words).toEqual([
    'Saturation 45 percent, brightness 80 percent',
    '210 degrees, blue',
  ])
})

test('a pointer is placed as a share of the box and held on its edge when it leaves', () => {
  // Arrange
  const box = { left: 10, top: 10, width: 100, height: 50 }

  // Act
  const results = [
    shareOfBox(box, 60, 35),
    shareOfBox(box, -40, 500),
    shareOfBox(box, 110, 10),
  ]

  // Assert
  expect(results).toEqual([
    { across: 0.5, down: 0.5 },
    { across: 0, down: 1 },
    { across: 1, down: 0 },
  ])
  expect(clamp(120, 0, 100)).toBe(100)
})

test('white text is picked on a dark colour and black text on a light one', () => {
  // Arrange
  const colours = ['#0072b2', '#f0e442', '#475569', '#56b4e9']

  // Act
  const texts = colours.map((hex) => {
    const rgb = parseHex(hex)
    return rgb === null ? null : readableTextOn(rgb)
  })

  // Assert
  expect(texts).toEqual(['#ffffff', '#000000', '#ffffff', '#000000'])
})
