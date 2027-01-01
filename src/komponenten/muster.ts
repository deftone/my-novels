import type { Groesse } from '../daten/ausschnitt'
import { RASTER, type Strich } from '../daten/striche'
import type { Punkt } from './zoom'

/**
 * Gestrichelt und gepunktet. Das Muster des Browsers (stroke-dasharray) folgt jedem Zittern und jedem Zurückspringen der
 * gemessenen Punkte, die Lücken hingen dadurch vom Maltempo ab. Hier wird wie mit einem Zirkel abgeschritten: Die nächste
 * Grenze liegt immer gleich weit Luftlinie von der vorigen.
 */

const SCHRITTE = { gestrichelt: 2.5, gepunktet: 2 }

/** Länge eines Striches und einer Lücke oder Abstand zweier Punkte, als Anteil der Bildbreite. Wächst mit der Dicke. */
export const schrittlaenge = (art: NonNullable<Strich['art']>, dicke: number): number => SCHRITTE[art] * Math.max(dicke, 0.002)

const mitte = (a: Punkt, b: Punkt): Punkt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const abstand = (a: Punkt, b: Punkt) => Math.hypot(a.x - b.x, a.y - b.y)

/** Dieselbe geglättete Kurve wie in `strichpfad`, als Punkte mit höchstens `luecke` Abstand. */
export function alsKurve(punkte: Punkt[], luecke: number): Punkt[] {
  const kurve = punkte.slice(0, 1)
  let von = punkte[0]!
  for (let i = 1; i < punkte.length; i++) {
    const ueber = punkte[i]!
    const bis = i < punkte.length - 1 ? mitte(ueber, punkte[i + 1]!) : ueber
    const n = Math.max(1, Math.ceil((abstand(von, ueber) + abstand(ueber, bis)) / luecke))
    for (let k = 1; k <= n; k++) {
      const [t, s] = [k / n, 1 - k / n]
      kurve.push({ x: s * s * von.x + 2 * s * t * ueber.x + t * t * bis.x, y: s * s * von.y + 2 * s * t * ueber.y + t * t * bis.y })
    }
    von = bis
  }
  return kurve
}

/**
 * Schreitet die Kurve ab. `wege` sagt für jeden ihrer Punkte, wie weit das Muster dort ist, `folge` enthält zusätzlich die Grenzen.
 * `versatz` ist der Stand des Musters am Anfang.
 */
export function schreiteAb(kurve: Punkt[], schritt: number, versatz = 0): { wege: number[]; folge: { punkt: Punkt; grenze: boolean }[] } {
  let anker = kurve[0]!
  let stand = versatz
  let noch = schritt - versatz % schritt
  const wege = [versatz]
  const folge = [{ punkt: anker, grenze: false }]
  for (let i = 1; i < kurve.length; i++) {
    const d = kurve[i]!
    let c = kurve[i - 1]!
    while (abstand(anker, d) >= noch) {
      c = austritt(c, d, anker, noch)
      folge.push({ punkt: c, grenze: true })
      anker = c
      stand += noch
      noch = schritt
    }
    folge.push({ punkt: d, grenze: false })
    wege.push(Math.max(wege[i - 1]!, stand + abstand(anker, d)))
  }
  return { wege, folge }
}

/** Wo die Strecke c–d den Kreis um `m` verlässt. c liegt darin, d nicht. */
function austritt(c: Punkt, d: Punkt, m: Punkt, radius: number): Punkt {
  const [dx, dy, ex, ey] = [d.x - c.x, d.y - c.y, c.x - m.x, c.y - m.y]
  const a = dx * dx + dy * dy
  if (a === 0) return d
  const b = dx * ex + dy * ey
  const t = Math.min(1, Math.max(0, (-b + Math.sqrt(Math.max(0, b * b - a * (ex * ex + ey * ey - radius * radius)))) / a))
  return { x: c.x + dx * t, y: c.y + dy * t }
}

const runde = (wert: number) => Math.round(wert * 10) / 10
const ort = (p: Punkt) => `${runde(p.x)},${runde(p.y)}`

/** Jeder Strich und jeder Punkt des Musters als eigenes Stück eines SVG-Pfads. */
export function musterpfad({ punkte, dicke, versatz = 0 }: Strich, art: NonNullable<Strich['art']>, bild: Groesse): string {
  const p: Punkt[] = []
  for (let i = 0; i + 1 < punkte.length; i += 2) p.push({ x: punkte[i]! / RASTER * bild.breite, y: punkte[i + 1]! / RASTER * bild.hoehe })
  const schritt = schrittlaenge(art, dicke) * bild.breite
  const { folge } = schreiteAb(alsKurve(p, schritt / 4), schritt, versatz * bild.breite)
  if (art === 'gepunktet') return folge.filter((f, i) => f.grenze || (i === 0 && versatz === 0)).map((f) => `M${ort(f.punkt)} l0.1 0`).join(' ')
  let sichtbar = Math.floor(versatz * bild.breite / schritt) % 2 === 0
  let pfad = sichtbar ? `M${ort(p[0]!)}` : ''
  for (const f of folge.slice(1)) {
    if (sichtbar) pfad += ` L${ort(f.punkt)}`
    if (!f.grenze) continue
    sichtbar = !sichtbar
    if (sichtbar) pfad += ` M${ort(f.punkt)}`
  }
  return pfad.trim()
}
