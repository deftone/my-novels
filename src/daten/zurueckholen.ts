import { ladeBuecher, type Buch } from './buecher'
import { db, type AppDatenbank, type VerschlossenerInhalt, type VerschlossenesBild } from './db'
import { VerstaendlicherFehler } from './fehler'
import type { GeholteSicherung } from './github'
import { ladeGeraeteschluessel } from './schluessel'
import { istBildLesbar, oeffneGesicherten } from './tresor'

/**
 * Ergänzt aus einer Sicherung, was in der App fehlt. Vorhandenes wird nie geändert oder gelöscht,
 * denn durch den Abgleich wirkt alles auf jedem Gerät.
 */

type Bildangaben = Omit<VerschlossenesBild, 'geheim'>

/** Was von einem Buch fehlt. */
export interface Fund {
  buchId: string
  titel: string
  /** Das ganze Buch ist weg, nicht nur etwas darin. */
  geloescht: boolean
  inhalte: VerschlossenerInhalt[]
  bilder: Bildangaben[]
}

/** Die Buchliste selbst heißt „buecher“, alles in einem Buch beginnt mit „Buch-ID/“. */
const buchVon = (satz: { id: string; gehoertZu: string }) => satz.gehoertZu === 'buecher' ? satz.id : satz.gehoertZu.split('/')[0]!

/** Vergleicht, ohne etwas zu ändern. */
export async function sucheFehlendes({ stand }: GeholteSicherung, datenbank: AppDatenbank = db): Promise<Fund[]> {
  const geraet = await ladeGeraeteschluessel(datenbank)
  if (!stand.schluesselpakete.some((s) => (s as { id: string }).id === geraet?.satzId)) {
    throw new VerstaendlicherFehler('Diese Sicherung gehört zu einem anderen Geheimwort. Sie lässt sich hier nicht öffnen.')
  }
  const { inhalte, bilder } = await fehlende(stand.inhalte, stand.bilder, datenbank)
  const vorhanden = new Map((await ladeBuecher(datenbank)).map((b) => [b.id, b.lesbar ? b.wert.titel : 'Buch ohne lesbaren Titel']))
  const funde = new Map<string, Fund>()
  for (const satz of stand.inhalte.filter((i) => i.gehoertZu === 'buecher')) {
    const buch = vorhanden.has(satz.id) ? undefined : await oeffneGesicherten<Buch>(satz, datenbank)
    const titel = vorhanden.get(satz.id) ?? (buch?.lesbar ? buch.wert.titel : 'Buch ohne lesbaren Titel')
    funde.set(satz.id, { buchId: satz.id, titel, geloescht: !vorhanden.has(satz.id), inhalte: [], bilder: [] })
  }
  // Was zu keinem Buch der Sicherung gehört, wäre in der App unsichtbar und bleibt weg.
  for (const i of inhalte) funde.get(buchVon(i))?.inhalte.push(i)
  for (const b of bilder) funde.get(buchVon(b))?.bilder.push(b)
  return [...funde.values()].filter((f) => f.inhalte.length + f.bilder.length > 0)
    .sort((a, b) => Number(b.geloescht) - Number(a.geloescht) || a.titel.localeCompare(b.titel, 'de'))
}

/** Hat eine Stelle inzwischen ein anderes Bild, bleibt das alte weg. Es läge sonst unsichtbar darunter. */
async function fehlende(inhalte: VerschlossenerInhalt[], bilder: Bildangaben[], datenbank: AppDatenbank) {
  const ids = new Set(await datenbank.inhalte.toCollection().primaryKeys())
  const belegt = new Set(await datenbank.bilder.orderBy('gehoertZu').uniqueKeys() as string[])
  return { inhalte: inhalte.filter((i) => !ids.has(i.id)), bilder: bilder.filter((b) => !belegt.has(b.gehoertZu)) }
}

export interface Ergebnis {
  inhalte: number
  bilder: number
  /** Beschädigt oder schon beim Sichern nicht dabei. */
  fehlt: number
}

/** Holt die gewählten Funde zurück, alles zusammen oder gar nichts. */
export async function holeZurueck(funde: Fund[], { holeBild }: GeholteSicherung, datenbank: AppDatenbank = db): Promise<Ergebnis> {
  const inhalte: VerschlossenerInhalt[] = []
  const bilder: VerschlossenesBild[] = []
  let fehlt = 0
  // Erst alles laden und prüfen, damit nichts halb Geladenes in die App und auf die anderen Geräte kommt.
  for (const fund of funde) {
    for (const { id, gehoertZu, angelegtAm, reihenfolge, satzId, geheim } of fund.inhalte) {
      const satz = { id, gehoertZu, angelegtAm, reihenfolge, satzId, geheim }
      if ((await oeffneGesicherten(satz, datenbank)).lesbar) inhalte.push(satz)
      else fehlt++
    }
    for (const { id, gehoertZu, angelegtAm, satzId } of fund.bilder) {
      const geheim = await holeBild(id)
      if (geheim && await istBildLesbar(id, geheim, datenbank)) bilder.push({ id, gehoertZu, angelegtAm, satzId, geheim })
      else fehlt++
    }
  }
  return datenbank.transaction('rw', datenbank.inhalte, datenbank.bilder, async () => {
    // Noch einmal vergleichen: Während des Ladens kann der Abgleich etwas gebracht haben.
    const neu = await fehlende(inhalte, bilder, datenbank)
    await datenbank.inhalte.bulkAdd(neu.inhalte)
    await datenbank.bilder.bulkAdd(neu.bilder as VerschlossenesBild[])
    return { inhalte: neu.inhalte.length, bilder: neu.bilder.length, fehlt }
  })
}
