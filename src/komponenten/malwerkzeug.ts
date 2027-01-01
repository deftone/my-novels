import { RASTER, type Strich } from '../daten/striche'
import { alsKurve, schreiteAb, schrittlaenge } from './muster'
import type { Punkt } from './zoom'

export const FARBEN = [
  { name: 'Rot', wert: '#b3261e' }, { name: 'Gelb', wert: '#f5c400' }, { name: 'Grün', wert: '#2e7d32' }, { name: 'Blau', wert: '#1f5fbf' },
  { name: 'Lila', wert: '#7b3fa0' }, { name: 'Weiß', wert: '#ffffff' }, { name: 'Schwarz', wert: '#1a1a1a' },
]

const DUENN = 0.0015
const DICK = 0.04

/** Der Regler geht von 0 bis 1. Er wächst im Verhältnis, damit sich auch feine Striche genau einstellen lassen. */
export const alsDicke = (regler: number): number => DUENN * (DICK / DUENN) ** regler

export const ARTEN = ['durchgezogen', 'gestrichelt', 'gepunktet'] as const
export type Strichart = typeof ARTEN[number]

/** Kürzere Reste (Anteil der Bildbreite) sähe man nur noch als Krümel. */
const KRUEMEL = 0.001

/**
 * Was vom Strich bleibt, wenn der Radierer von `a` nach `b` fährt. undefined, wenn er ihn nicht berührt.
 * `radius` ist ein Anteil der Bildbreite, `verhaeltnis` Höhe durch Breite.
 */
export function radiere(strich: Strich, a: Punkt, b: Punkt, radius: number, verhaeltnis: number): Strich[] | undefined {
  // Die Enden sind rund und ragen um die halbe Dicke hinaus. So ist die Lücke am Ende genau so breit wie der Radierer.
  const reichweite = radius + strich.dicke / 2
  const [von, bis] = [a, b].map((p) => ({ x: p.x, y: p.y * verhaeltnis })) as [Punkt, Punkt]
  let punkte: Punkt[] = []
  for (let i = 0; i < strich.punkte.length; i += 2) punkte.push({ x: strich.punkte[i]! / RASTER, y: strich.punkte[i + 1]! / RASTER * verhaeltnis })
  if (punkte.length === 1) return zurStrecke(punkte[0]!, von, bis) <= reichweite ? [] : undefined

  const getrennt = punkte.slice(1).some((d, i) => bereich(punkte[i]!, d, von, bis, reichweite))
  if (!getrennt) return undefined
  // Bei Mustern dieselbe Kurve abschreiten wie beim Zeichnen, damit der Rest genau dort weitergeht.
  let wege: number[] | undefined
  if (strich.art) {
    const schritt = schrittlaenge(strich.art, strich.dicke)
    punkte = alsKurve(punkte, schritt / 4)
    wege = schreiteAb(punkte, schritt, strich.versatz).wege
  }

  const reste: Strich[] = []
  let laenge = 0
  let rest = { punkte: [punkte[0]!], ab: 0, versatz: strich.versatz ?? 0 }
  const schliesse = (ende: number) => {
    if (ende - rest.ab < KRUEMEL) return
    const neu: Strich = { ...strich, punkte: rest.punkte.flatMap((p) => [Math.round(p.x * RASTER), Math.round(p.y / verhaeltnis * RASTER)]) }
    if (strich.art) neu.versatz = rest.versatz
    reste.push(neu)
  }
  for (let i = 1; i < punkte.length; i++) {
    const [c, d] = [punkte[i - 1]!, punkte[i]!]
    const stueck = Math.hypot(d.x - c.x, d.y - c.y)
    const weg = bereich(c, d, von, bis, reichweite)
    if (weg) {
      if (weg[0] > 0) rest.punkte.push(zwischen(c, d, weg[0]))
      schliesse(laenge + weg[0] * stueck)
      const versatz = wege ? wege[i - 1]! + weg[1] * (wege[i]! - wege[i - 1]!) : 0
      rest = { punkte: [zwischen(c, d, weg[1])], ab: laenge + weg[1] * stueck, versatz }
    }
    if (!weg || weg[1] < 1) rest.punkte.push(d)
    laenge += stueck
  }
  schliesse(laenge)
  return reste
}

const zwischen = (c: Punkt, d: Punkt, t: number): Punkt => ({ x: c.x + (d.x - c.x) * t, y: c.y + (d.y - c.y) * t })

/** Von wo bis wo (0 bis 1) die Strecke c–d näher als `r` an a–b liegt. */
function bereich(c: Punkt, d: Punkt, a: Punkt, b: Punkt, r: number): [number, number] | undefined {
  // Das meiste liegt weit weg, das geht ohne genaue Rechnung.
  if (Math.max(c.x, d.x) < Math.min(a.x, b.x) - r || Math.min(c.x, d.x) > Math.max(a.x, b.x) + r
    || Math.max(c.y, d.y) < Math.min(a.y, b.y) - r || Math.min(c.y, d.y) > Math.max(a.y, b.y) + r) return undefined
  const abstand = (t: number) => zurStrecke(zwischen(c, d, t), a, b)
  // Entlang der Strecke fällt der Abstand erst und steigt dann. Deshalb lässt sich die nächste Stelle eingrenzen.
  let [links, rechts] = [0, 1]
  for (let i = 0; i < 40; i++) {
    const [m, n] = [links + (rechts - links) / 3, rechts - (rechts - links) / 3]
    if (abstand(m) <= abstand(n)) rechts = n
    else links = m
  }
  const naechste = [0, 1, (links + rechts) / 2].reduce((x, y) => abstand(y) < abstand(x) ? y : x)
  if (abstand(naechste) > r) return undefined
  const grenze = (aussen: number) => {
    if (abstand(aussen) <= r) return aussen
    let [innen, fern] = [naechste, aussen]
    for (let i = 0; i < 25; i++) {
      const mitte = (innen + fern) / 2
      if (abstand(mitte) <= r) innen = mitte
      else fern = mitte
    }
    return innen
  }
  return [grenze(0), grenze(1)]
}

function zurStrecke(p: Punkt, a: Punkt, b: Punkt): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const laenge = dx * dx + dy * dy
  const t = laenge === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / laenge))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}
