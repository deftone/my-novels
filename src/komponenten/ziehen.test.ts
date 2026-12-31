import { expect, it } from 'vitest'
import { ausweichen, verschoben, zielstelle } from './ziehen'

// Unterschiedlich hoch, mit 10 Pixeln Abstand.
const lagen = [{ oben: 0, hoehe: 100 }, { oben: 110, hoehe: 200 }, { oben: 320, hoehe: 100 }]

it('findet die Stelle, sobald die Mitte des Nachbarn erreicht ist', () => {
  expect(zielstelle(lagen, 0, 0)).toBe(0)
  expect(zielstelle(lagen, 0, 109)).toBe(0)
  expect(zielstelle(lagen, 0, 111)).toBe(1)
  expect(zielstelle(lagen, 0, 5000)).toBe(2)
  expect(zielstelle(lagen, 2, -111)).toBe(1)
  expect(zielstelle(lagen, 2, -5000)).toBe(0)
  expect(zielstelle(lagen, 1, 0)).toBe(1)
})

it('lässt nur die Einträge dazwischen ausweichen', () => {
  expect([1, 2].map((i) => ausweichen(lagen, 0, 1, i))).toEqual([-110, 0])
  expect([0, 1].map((i) => ausweichen(lagen, 2, 0, i))).toEqual([110, 110])
})

it('verschiebt in beide Richtungen', () => {
  expect(verschoben(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
  expect(verschoben(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
})
