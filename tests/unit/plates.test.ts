import { expect, test } from 'vitest'
import { PLATE_STYLE, PLATES_KG, platesPerSide } from '@/lib/domain/plates'

test('platesPerSide is greedy and draws nothing at or below the bar', () => {
  expect(platesPerSide(20)).toEqual([])
  expect(platesPerSide(15)).toEqual([])
  expect(platesPerSide(102.5)).toEqual([25, 15, 1.25])
  expect(platesPerSide(47.5)).toEqual([10, 2.5, 1.25])
  expect(platesPerSide(21)).toEqual([]) // 0.5 per side → leftover ignored
})

test('plate heights strictly decrease', () => {
  const h = PLATES_KG.map(kg => PLATE_STYLE[kg].heightPct)
  expect(h.every((v, i) => i === 0 || v < h[i - 1])).toBe(true)
})

test('platesPerSide skips plates above the chosen maximum', () => {
  expect(platesPerSide(102.5, 20)).toEqual([20, 20, 1.25])
  expect(platesPerSide(102.5, 25)).toEqual([25, 15, 1.25])
})
