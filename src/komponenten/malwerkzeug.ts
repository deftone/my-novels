import { RASTER, type Strich } from '../daten/striche'
import type { Punkt } from './zoom'

export const FARBEN = [
  { name: 'Rot', wert: '#b3261e' }, { name: 'Gelb', wert: '#f5c400' }, { name: 'Grün', wert: '#2e7d32' }, { name: 'Blau', wert: '#1f5fbf' },
  { name: 'Lila', wert: '#7b3fa0' }, { name: 'Weiß', wert: '#ffffff' }, { name: 'Schwarz', wert: '#1a1a1a' },
]

const DUENN = 0.0015
const DICK = 0.04

/** Der Regler geht von 0 bis 1. Er wächst im Verhältnis, damit sich auch feine Striche genau einstellen lassen. */
export const alsDicke = (regler: number): number => DUENN * (DICK / DUENN) ** regler

/** Ob der Radierer auf dem Weg von `a` nach `b` den Strich berührt. `radius` ist ein Anteil der Bildbreite, `verhaeltnis` Höhe durch Breite. */
export function trifft(strich: Strich, a: Punkt, b: Punkt, radius: number, verhaeltnis: number): boolean {
  const reichweite = radius + strich.dicke / 2
  const [von, bis] = [a, b].map((p) => ({ x: p.x, y: p.y * verhaeltnis })) as [Punkt, Punkt]
  const punkt = (i: number): Punkt => ({ x: strich.punkte[i]! / RASTER, y: strich.punkte[i + 1]! / RASTER * verhaeltnis })
  let vorher = punkt(0)
  for (let i = 0; i < strich.punkte.length; i += 2) {
    const jetzt = punkt(i)
    if (abstand(von, bis, vorher, jetzt) <= reichweite) return true
    vorher = jetzt
  }
  return false
}

/** Kürzester Abstand zweier Strecken. */
function abstand(a: Punkt, b: Punkt, c: Punkt, d: Punkt): number {
  const seite = (p: Punkt, q: Punkt, r: Punkt) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x))
  if (seite(a, b, c) * seite(a, b, d) < 0 && seite(c, d, a) * seite(c, d, b) < 0) return 0
  return Math.min(zurStrecke(a, c, d), zurStrecke(b, c, d), zurStrecke(c, a, b), zurStrecke(d, a, b))
}

function zurStrecke(p: Punkt, a: Punkt, b: Punkt): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const laenge = dx * dx + dy * dy
  const t = laenge === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / laenge))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}
