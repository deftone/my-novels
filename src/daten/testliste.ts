import { db, type AppDatenbank, type Testeintrag } from './db'

/** Alle Einträge, die ältesten zuerst. */
export function ladeTestliste(datenbank: AppDatenbank = db): Promise<Testeintrag[]> {
  return datenbank.testliste.orderBy('erstelltAm').toArray()
}

/** Leere Eingaben werden übergangen. */
export async function ergaenzeTesteintrag(text: string, datenbank: AppDatenbank = db): Promise<void> {
  const inhalt = text.trim()
  if (!inhalt) return
  await datenbank.testliste.add({ id: crypto.randomUUID(), text: inhalt, erstelltAm: new Date().toISOString() })
}

export async function loescheTesteintrag(id: string, datenbank: AppDatenbank = db): Promise<void> {
  await datenbank.testliste.delete(id)
}
