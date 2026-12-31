import { expect, it } from 'vitest'
import { verschobenerWert, willVerschieben } from './regler'

it('rechnet Pixel in Werte um und bleibt in den Grenzen', () => {
  expect(verschobenerWert(50, 60, 200)).toBe(80)
  expect(verschobenerWert(80, -200, 200)).toBe(0)
  expect(verschobenerWert(80, 200, 200)).toBe(100)
  expect(verschobenerWert(80, 5, 0)).toBe(100)
})

it('rastet nur nahe der Mitte ein', () => {
  expect(verschobenerWert(80, -55, 200)).toBe(50)
  expect(verschobenerWert(80, -50, 200)).toBe(55)
})

it('hält Scrollen und kleines Zittern nicht für Verschieben', () => {
  expect(willVerschieben(4, 0)).toBe(false)
  expect(willVerschieben(10, 30)).toBe(false)
  expect(willVerschieben(-10, 3)).toBe(true)
})
