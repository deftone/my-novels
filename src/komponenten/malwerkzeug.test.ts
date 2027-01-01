import { expect, it } from 'vitest'
import { alsDicke, trifft } from './malwerkzeug'

const strich = (punkte: number[], dicke = 0.01) => ({ farbe: '#000', dicke, punkte })
const waagerecht = strich([2000, 5000, 8000, 5000])

it('stellt die Dicke von fein bis dick ein', () => {
  expect([alsDicke(0), alsDicke(1)]).toEqual([expect.closeTo(0.0015), expect.closeTo(0.04)])
  expect(alsDicke(0.5)).toBeLessThan(0.01)
})

it('trifft beim schnellen Überqueren, auch zwischen zwei Punkten', () => {
  expect(trifft(waagerecht, { x: 0.5, y: 0.1 }, { x: 0.5, y: 0.9 }, 0.001, 1)).toBe(true)
  expect(trifft(waagerecht, { x: 0.9, y: 0.1 }, { x: 0.9, y: 0.9 }, 0.001, 1)).toBe(false)
})

it('rechnet Radius, Dicke und Seitenverhältnis ein', () => {
  const daneben = { x: 0.5, y: 0.54 }
  expect(trifft(waagerecht, daneben, daneben, 0.01, 1)).toBe(false)
  expect(trifft(waagerecht, daneben, daneben, 0.01, 0.3)).toBe(true)
  expect(trifft(strich([2000, 5000, 8000, 5000], 0.08), daneben, daneben, 0.01, 1)).toBe(true)
})

it('trifft auch einen einzelnen Punkt', () => {
  expect(trifft(strich([5000, 5000]), { x: 0.49, y: 0.5 }, { x: 0.49, y: 0.5 }, 0.01, 1)).toBe(true)
})
