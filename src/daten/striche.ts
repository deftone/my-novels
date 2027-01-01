import { db, type AppDatenbank } from './db'
import { nacheinander } from './nacheinander'
import { ersetze, legeAb, lies, type Inhalt } from './tresor'

/**
 * Was auf eine Karte gemalt wurde. Jeder Strich ist ein eigener Datensatz und ändert sich nie.
 * Er gehört zur Karte und nicht zu ihrem Bild, deshalb bleibt das Gemalte, wenn das Bild ausgetauscht wird.
 */
export interface Strich {
  farbe: string
  /** Anteil an der Breite des Bildes. */
  dicke: number
  /** Abwechselnd x und y als ganze Zahlen, 0 ist links oder oben, RASTER rechts oder unten. */
  punkte: number[]
  /** Fehlt bei durchgezogenen. */
  art?: 'gestrichelt' | 'gepunktet'
  /** Nach dem Radieren: Wo im Muster dieser Rest anfängt, als Anteil der Bildbreite. Sonst verschöbe es sich. */
  versatz?: number
}

export const RASTER = 10_000

/** Beginnt mit dem Pfad der Karte, damit das Gemalte mit ihr gelöscht wird. */
const liste = (buchId: string, karteId: string) => `${buchId}/karten/${karteId}/striche`

/** Nur lesbare Striche, ältere zuerst. Ein unlesbarer bleibt gespeichert, zu sehen gibt es an ihm nichts. */
export async function ladeStriche(buchId: string, karteId: string, bekannt?: Map<string, Inhalt<Strich>>, datenbank: AppDatenbank = db): Promise<GespeicherterStrich[]> {
  return (await lies<Strich>(liste(buchId, karteId), datenbank, bekannt)).flatMap((s) => s.lesbar ? [{ id: s.id, strich: s.wert }] : [])
}

/** Ergibt die ID. Schnell aufeinander folgende Striche behalten ihre Reihenfolge. */
export function legeStrichAb(buchId: string, karteId: string, strich: Strich, datenbank: AppDatenbank = db): Promise<string> {
  const ort = liste(buchId, karteId)
  let id = ''
  return nacheinander(ort, async () => { id = await legeAb(ort, strich, datenbank) }).then(() => id)
}

export interface GespeicherterStrich { id: string; strich: Strich }

/**
 * Ersetzt Striche durch das, was nach dem Radieren von ihnen übrig ist, an derselben Stelle in der Reihenfolge.
 * Die Rückgabe stellt die ganzen Striche wieder her.
 */
export const ersetzeStriche = (buchId: string, karteId: string, neu: ReadonlyMap<string, GespeicherterStrich[]>, datenbank: AppDatenbank = db): Promise<() => Promise<void>> =>
  nacheinander(liste(buchId, karteId), () => ersetze(new Map([...neu].map(([id, reste]) => [id, reste.map((r) => ({ id: r.id, wert: r.strich }))])), datenbank))
