import type { Groesse } from '../daten/ausschnitt'
import { RASTER, type Strich } from '../daten/striche'

/** Der Strich als Pfad für SVG. Die Kurven laufen durch die Mitten zwischen den Punkten, das glättet Ecken. */
export function strichpfad(punkte: number[], bild: Groesse): string {
  const p: [number, number][] = []
  for (let i = 0; i + 1 < punkte.length; i += 2) p.push([runde(punkte[i]! / RASTER * bild.breite), runde(punkte[i + 1]! / RASTER * bild.hoehe)])
  const [erster, zweiter] = p
  if (!erster) return ''
  // Ein Tipp mit dem Stift wird ein Punkt. Ganz ohne Länge zeichnen ihn nicht alle Browser.
  if (!zweiter) return `M${erster} l0.1 0`
  let pfad = `M${erster}`
  for (let i = 1; i < p.length - 1; i++) pfad += ` Q${p[i]} ${runde((p[i]![0] + p[i + 1]![0]) / 2)},${runde((p[i]![1] + p[i + 1]![1]) / 2)}`
  return `${pfad} L${p.at(-1)}`
}

const runde = (wert: number) => Math.round(wert * 10) / 10

/** Muster für gestrichelte und gepunktete Striche. Es wächst mit der Dicke, die runden Enden sind eingerechnet. */
export function strichmuster({ art, dicke, versatz = 0 }: Strich, breite: number): { strokeDasharray?: string; strokeDashoffset?: number } {
  if (!art) return {}
  const einheit = Math.max(dicke, 0.002) * breite
  // Ganz ohne Länge zeichnen nicht alle Browser einen Punkt.
  const [strich, luecke] = art === 'gestrichelt' ? [2.5 * einheit, 2.5 * einheit] : [0.01, 2 * einheit]
  return { strokeDasharray: `${runde(strich) || strich} ${runde(luecke)}`, strokeDashoffset: runde(versatz * breite) }
}
