import { db, type AppDatenbank } from './db'
import { nacheinander } from './nacheinander'
import { legeAb, lies, nimmHeraus, type Inhalt } from './tresor'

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
}

export const RASTER = 10_000

/** Beginnt mit dem Pfad der Karte, damit das Gemalte mit ihr gelöscht wird. */
const liste = (buchId: string, karteId: string) => `${buchId}/karten/${karteId}/striche`

/** Nur lesbare Striche, ältere zuerst. Ein unlesbarer bleibt gespeichert, zu sehen gibt es an ihm nichts. */
export async function ladeStriche(buchId: string, karteId: string, bekannt?: Map<string, Inhalt<Strich>>, datenbank: AppDatenbank = db): Promise<{ id: string; strich: Strich }[]> {
  return (await lies<Strich>(liste(buchId, karteId), datenbank, bekannt)).flatMap((s) => s.lesbar ? [{ id: s.id, strich: s.wert }] : [])
}

/** Ergibt die ID. Schnell aufeinander folgende Striche behalten ihre Reihenfolge. */
export function legeStrichAb(buchId: string, karteId: string, strich: Strich, datenbank: AppDatenbank = db): Promise<string> {
  const ort = liste(buchId, karteId)
  let id = ''
  return nacheinander(ort, async () => { id = await legeAb(ort, strich, datenbank) }).then(() => id)
}

/** Die Rückgabe holt die Striche zurück, auch in der Reihenfolge an ihre alte Stelle. */
export const entferneStriche = (ids: string[], datenbank: AppDatenbank = db): Promise<() => Promise<void>> => nimmHeraus(ids, datenbank)
