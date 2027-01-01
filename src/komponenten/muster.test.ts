import { expect, it } from 'vitest'
import type { Strich } from '../daten/striche'
import { radiere } from './malwerkzeug'
import { musterpfad } from './muster'

const bild = { breite: 2000, hoehe: 1000 }
/** Derselbe Bogen, mit vielen oder wenigen Messpunkten. `stoere` verändert sie. */
function bogen(anzahl: number, art: 'gestrichelt' | 'gepunktet', stoere = (_: number, x: number, y: number) => [x, y]): Strich {
  const punkte = Array.from({ length: anzahl }, (_, i) => {
    const w = Math.PI * i / (anzahl - 1)
    return stoere(i, 5000 - 3000 * Math.cos(w), 8000 - 6000 * Math.sin(w)).map(Math.round)
  }).flat()
  return { farbe: '#000', dicke: 0.01, art, punkte }
}
const zahlen = (s: string) => s.split(/[ ,LM]+/).filter(Boolean).map(Number)
/** Anfang und Ende jedes sichtbaren Stücks. */
const stuecke = (pfad: string) => pfad.split('M').filter(Boolean).map((s) => { const z = zahlen(s); return { von: z.slice(0, 2), bis: z.slice(-2) } })
const weite = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!)
const luecken = (s: Strich) => { const t = stuecke(musterpfad(s, 'gestrichelt', bild)); return t.slice(1).map((x, i) => weite(t[i]!.bis, x.von)) }

const zittern = (i: number, x: number, y: number) => [x + 12 * Math.sin(i * 2.3), y + 24 * Math.cos(i * 1.7)]

it('macht gleiche Lücken, egal wie schnell und wie ruhig gemalt wird', () => {
  for (const s of [bogen(600, 'gestrichelt'), bogen(12, 'gestrichelt'), bogen(600, 'gestrichelt', zittern)]) {
    for (const l of luecken(s)) expect(Math.abs(l - 50)).toBeLessThan(0.3)
    expect(luecken(s).length).toBeGreaterThan(15)
  }
  expect(Math.abs(luecken(bogen(600, 'gestrichelt')).length - luecken(bogen(12, 'gestrichelt')).length)).toBeLessThanOrEqual(1)
})

it('setzt auch Punkte gleichmäßig und fängt mit einem an', () => {
  for (const n of [600, 12]) {
    const orte = musterpfad(bogen(n, 'gepunktet'), 'gepunktet', bild).split('M').filter(Boolean).map((s) => zahlen(s).slice(0, 2))
    expect(orte[0]).toEqual([400, 800])
    for (const [i, o] of orte.slice(1).entries()) expect(Math.abs(weite(orte[i]!, o) - 40)).toBeLessThan(0.3)
  }
})

it('lässt das übrige Muster beim Radieren an seiner Stelle', () => {
  for (const n of [600, 14]) {
    const ganz = bogen(n, 'gestrichelt')
    const rechts = radiere(ganz, { x: 0.5, y: 0 }, { x: 0.5, y: 0.5 }, 0.01, 0.5)!.at(-1)!
    const vorher = stuecke(musterpfad(ganz, 'gestrichelt', bild))
    // Das erste Stück kann angeschnitten sein.
    const nachher = stuecke(musterpfad(rechts, 'gestrichelt', bild)).slice(1, -1)
    expect(nachher.length).toBeGreaterThan(5)
    for (const s of nachher) expect(Math.min(...vorher.map((v) => weite(v.von, s.von)))).toBeLessThan(4)
  }
})
