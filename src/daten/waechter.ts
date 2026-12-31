import { db, type AppDatenbank } from './db'
import { VerstaendlicherFehler } from './fehler'

/** So lange darf eine Antwort dauern. Normal sind wenige Millisekunden. */
export const FRIST_MS = 5000

/** Liest einmal quer durch alle Tabellen. Ergibt undefined, wenn alles antwortet, sonst den Grund. */
export async function pruefeDatenbank(datenbank: AppDatenbank = db, frist = FRIST_MS): Promise<string | undefined> {
  let wecker: ReturnType<typeof setTimeout> | undefined
  const zuSpaet = new Promise<string>((fertig) => {
    wecker = setTimeout(() => fertig(`keine Antwort nach ${frist / 1000} Sekunden, Verbindung ${datenbank.isOpen() ? 'offen' : 'nicht offen'}`), frist)
  })
  // Eine Sperre auf nur einer Tabelle hält diese Abfrage ebenso auf wie die Seiten der App.
  const antwort = datenbank.transaction('r', datenbank.tables, () => datenbank.testliste.count())
    .then(() => undefined, (fehler: unknown) => beschreibe(fehler))
  const grund = await Promise.race([antwort, zuSpaet])
  clearTimeout(wecker)
  return grund
}

export function beschreibe(fehler: unknown): string {
  return fehler instanceof Error ? `${fehler.name}: ${fehler.message}` : String(fehler)
}

/** Für Meldungen, die wir selbst auf Deutsch geschrieben haben, ohne den technischen Namen davor. */
export function fehlertext(fehler: unknown): string {
  return fehler instanceof VerstaendlicherFehler ? fehler.message : `Das hat nicht geklappt. ${beschreibe(fehler)}`
}
