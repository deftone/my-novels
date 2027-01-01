import type { Groesse } from '../daten/ausschnitt'

/** Wie ein Bild in der Großansicht liegt: Vergrößerung und Verschiebung aus der Mitte in Pixeln. */
export interface Ansicht {
  zoom: number
  x: number
  y: number
}

export interface Punkt { x: number; y: number }

/** Das ganze Bild, so groß es auf den Bildschirm passt. */
export const GANZ: Ansicht = { zoom: 1, x: 0, y: 0 }
export const MAX_ZOOM = 8
/** So weit vergrößert ein doppelter Tipp. */
export const TIPP_ZOOM = 3

/** Hält das Bild am Bildschirmrand fest. Ist es in einer Richtung kleiner als der Bildschirm, bleibt es dort in der Mitte. */
function begrenzt({ zoom, x, y }: Ansicht, flaeche: Groesse, bild: Groesse): Ansicht {
  const passend = Math.min(flaeche.breite / bild.breite, flaeche.hoehe / bild.hoehe)
  const halte = (wert: number, bildmass: number, flaechenmass: number) => {
    const spiel = Math.max(0, (bildmass * passend * zoom - flaechenmass) / 2)
    return spiel === 0 ? 0 : Math.min(spiel, Math.max(-spiel, wert))
  }
  return { zoom, x: halte(x, bild.breite, flaeche.breite), y: halte(y, bild.hoehe, flaeche.hoehe) }
}

export const verschoben = (a: Ansicht, dx: number, dy: number, flaeche: Groesse, bild: Groesse): Ansicht =>
  begrenzt({ ...a, x: a.x + dx, y: a.y + dy }, flaeche, bild)

/** Die Stelle unter `punkt` (gemessen von der Mitte der Fläche) bleibt beim Vergrößern unter dem Finger. */
export function gezoomt(a: Ansicht, zoom: number, punkt: Punkt, flaeche: Groesse, bild: Groesse): Ansicht {
  const neu = Math.min(MAX_ZOOM, Math.max(1, zoom))
  const faktor = neu / a.zoom
  return begrenzt({ zoom: neu, x: punkt.x - (punkt.x - a.x) * faktor, y: punkt.y - (punkt.y - a.y) * faktor }, flaeche, bild)
}

/** Welche Stelle des Bildes unter `punkt` (gemessen von der Mitte der Fläche) liegt, von 0 bis 1, am Bildrand festgehalten. */
export function aufBild(a: Ansicht, punkt: Punkt, flaeche: Groesse, bild: Groesse): Punkt {
  const passend = Math.min(flaeche.breite / bild.breite, flaeche.hoehe / bild.hoehe) * a.zoom
  const anteil = (wert: number, mass: number) => Math.min(1, Math.max(0, wert / (mass * passend) + 0.5))
  return { x: anteil(punkt.x - a.x, bild.breite), y: anteil(punkt.y - a.y, bild.hoehe) }
}
