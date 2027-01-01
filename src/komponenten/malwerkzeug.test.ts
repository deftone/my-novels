import { expect, it } from 'vitest'
import { alsDicke, radiere } from './malwerkzeug'

const strich = (punkte: number[], dicke = 0.01) => ({ farbe: '#000', dicke, punkte })
const waagerecht = strich([2000, 5000, 8000, 5000])

it('stellt die Dicke von fein bis dick ein', () => {
  expect([alsDicke(0), alsDicke(1)]).toEqual([expect.closeTo(0.0015), expect.closeTo(0.04)])
  expect(alsDicke(0.5)).toBeLessThan(0.01)
})

it('schneidet beim Überqueren nur die Stelle heraus, auch zwischen zwei Punkten', () => {
  const reste = radiere(waagerecht, { x: 0.5, y: 0.1 }, { x: 0.5, y: 0.9 }, 0.02, 1)!
  // Lücke: Radierer und auf jeder Seite die halbe Strichdicke für das runde Ende.
  expect(reste.map((r) => r.punkte)).toEqual([[2000, 5000, 4750, 5000], [5250, 5000, 8000, 5000]])
  expect(reste[0]).toMatchObject({ farbe: '#000', dicke: 0.01 })
  expect(radiere(waagerecht, { x: 0.9, y: 0.1 }, { x: 0.9, y: 0.9 }, 0.02, 1)).toBeUndefined()
})

it('kürzt am Ende und lässt nichts übrig, wenn alles überstrichen ist', () => {
  expect(radiere(waagerecht, { x: 0.8, y: 0.5 }, { x: 0.7, y: 0.5 }, 0.005, 1)!.map((r) => r.punkte)).toEqual([[2000, 5000, 6900, 5000]])
  expect(radiere(waagerecht, { x: 0.2, y: 0.5 }, { x: 0.8, y: 0.5 }, 0.005, 1)).toEqual([])
})

it('behält die übrigen Punkte einer Kurve', () => {
  const ecke = strich([1000, 1000, 5000, 1000, 5000, 5000, 9000, 5000], 0)
  expect(radiere(ecke, { x: 0.4, y: 0.3 }, { x: 0.6, y: 0.3 }, 0.05, 1)!.map((r) => r.punkte)).toEqual([[1000, 1000, 5000, 1000, 5000, 2500], [5000, 3500, 5000, 5000, 9000, 5000]])
})

it('rechnet Radius, Dicke und Seitenverhältnis ein', () => {
  const daneben = { x: 0.5, y: 0.54 }
  expect(radiere(waagerecht, daneben, daneben, 0.01, 1)).toBeUndefined()
  expect(radiere(waagerecht, daneben, daneben, 0.01, 0.3)).toHaveLength(2)
  expect(radiere(strich([2000, 5000, 8000, 5000], 0.08), daneben, daneben, 0.01, 1)).toHaveLength(2)
})

it('entfernt einen einzelnen Punkt ganz', () => {
  expect(radiere(strich([5000, 5000]), { x: 0.49, y: 0.5 }, { x: 0.49, y: 0.5 }, 0.01, 1)).toEqual([])
})

it('merkt sich bei Mustern, wo der Rest anfängt, auch beim zweiten Mal', () => {
  const muster = { ...waagerecht, art: 'gestrichelt' as const }
  const [, rechts] = radiere(muster, { x: 0.4, y: 0.5 }, { x: 0.4, y: 0.5 }, 0.015, 1)!
  expect(rechts!.versatz).toBeCloseTo(0.22)
  expect(radiere(rechts!, { x: 0.6, y: 0.5 }, { x: 0.6, y: 0.5 }, 0.015, 1)!.map((r) => r.versatz)).toEqual([expect.closeTo(0.22), expect.closeTo(0.42)])
})
