import { db, type AppDatenbank, type VerschlossenerInhalt, type VerschlossenesBild } from './db'
import { VerstaendlicherFehler } from './fehler'
import { ladeGeraeteschluessel, ladeSchluesselsatz } from './schluessel'

/**
 * Der Stand für eine Sicherung. Alles bleibt verschlüsselt, wie es in der Datenbank liegt. Dazu kommen die verpackten
 * Schlüssel, die sich nur mit Geheimwort oder Wiederherstellungscode öffnen lassen. Der geöffnete Schlüssel dieses
 * Geräts gehört nie in eine Sicherung.
 *
 * Die Felder sind einzeln aufgezählt, denn Dexie Cloud ergänzt eigene, zum Beispiel mit der Mailadresse.
 */
export const FORMAT = 1

export interface Sicherungsstand {
  app: 'my-novels'
  format: typeof FORMAT
  erstelltAm: string
  schluesselpakete: object[]
  inhalte: VerschlossenerInhalt[]
  /** Nur die Angaben. Die Bilder selbst liegen daneben, siehe github.ts. */
  bilder: Omit<VerschlossenesBild, 'geheim'>[]
}

export async function leseStand(jetzt: Date, datenbank: AppDatenbank = db): Promise<Sicherungsstand> {
  const [geraet, satz] = await Promise.all([ladeGeraeteschluessel(datenbank), ladeSchluesselsatz(datenbank)])
  // Ohne Anmeldung ist die Datenbank leer und ohne Schlüsselpaket wäre die Sicherung wertlos.
  if (!satz || geraet?.satzId !== satz.id) {
    throw new VerstaendlicherFehler('Dieses Gerät ist noch nicht freigeschaltet. Melde dich zuerst an und gib das Geheimwort ein.')
  }
  // In einer Transaktion, damit alles zum selben Zeitpunkt gehört.
  const { saetze, inhalte, bildIds } = await datenbank.transaction('r', datenbank.schluesselpakete, datenbank.inhalte, datenbank.bilder, async () => ({
    saetze: await datenbank.schluesselpakete.toArray(),
    inhalte: await datenbank.inhalte.toArray(),
    bildIds: await datenbank.bilder.toCollection().primaryKeys(),
  }))
  // Einzeln und erst nach der Transaktion: Dexie Cloud lädt fehlende Bilder beim Lesen nach und würde sonst so lange das Speichern aufhalten.
  const bilder: Sicherungsstand['bilder'] = []
  for (const bildId of bildIds) {
    const bild = await datenbank.bilder.get(bildId)
    if (bild) bilder.push({ id: bild.id, gehoertZu: bild.gehoertZu, angelegtAm: bild.angelegtAm, satzId: bild.satzId })
  }
  return {
    app: 'my-novels', format: FORMAT, erstelltAm: jetzt.toISOString(),
    schluesselpakete: saetze.map((s) => ({
      id: s.id, angelegtAm: s.angelegtAm,
      pakete: s.pakete.map((p) => ({
        art: p.art, ableitung: p.ableitung, runden: p.runden, fassung: p.fassung,
        salt: alsBase64(p.salt), iv: alsBase64(p.iv), daten: alsBase64(p.daten),
      })),
    })),
    inhalte: inhalte.map(({ id, gehoertZu, angelegtAm, reihenfolge, satzId, geheim }) => ({ id, gehoertZu, angelegtAm, reihenfolge, satzId, geheim })),
    bilder,
  }
}

/** Eine gelesene Sicherung. Einzelne kaputte Einträge machen nicht die ganze Sicherung unbrauchbar. */
export interface GepruefterStand extends Sicherungsstand { uebersprungen: number }

/** Prüft eine Sicherung, bevor irgendetwas damit geschieht. */
export function pruefeStand(text: string): GepruefterStand {
  let roh: unknown
  try {
    roh = JSON.parse(text)
  } catch {
    throw new VerstaendlicherFehler('Die Sicherung ist beschädigt: Die Datei ist nicht vollständig.')
  }
  if (!istObjekt(roh) || roh.app !== 'my-novels') throw new VerstaendlicherFehler('Das ist keine Sicherung von MyNovels.')
  if (roh.format !== FORMAT) throw new VerstaendlicherFehler('Diese Sicherung stammt aus einer neueren Version der App. Bitte aktualisiere die App.')
  const liste = (teil: string): unknown[] => {
    const wert = roh[teil]
    if (!Array.isArray(wert)) throw new VerstaendlicherFehler(`Die Sicherung ist beschädigt: Der Teil „${teil}“ fehlt.`)
    return wert
  }
  const sindTexte = (o: Record<string, unknown>, ...felder: string[]) => felder.every((f) => typeof o[f] === 'string' && o[f] !== '')
  const schluesselpakete = liste('schluesselpakete').filter((s): s is Record<string, unknown> => istObjekt(s) && sindTexte(s, 'id'))
  const inhalte = liste('inhalte').flatMap((i) => {
    if (!istObjekt(i) || !sindTexte(i, 'id', 'gehoertZu', 'angelegtAm', 'satzId')) return []
    if (!Array.isArray(i.geheim) || !i.geheim.every((g) => typeof g === 'string')) return []
    // Die ersten Einträge aus Etappe 1 haben noch keine Reihenfolge. Neuere bekommen dafür ebenfalls die Uhrzeit.
    const reihenfolge = Number.isFinite(i.reihenfolge) ? i.reihenfolge : Date.parse(i.angelegtAm as string) || 0
    return [{ ...i, reihenfolge } as unknown as VerschlossenerInhalt]
  })
  const bilder = liste('bilder').filter((b) => istObjekt(b) && sindTexte(b, 'id', 'gehoertZu', 'angelegtAm', 'satzId')) as Sicherungsstand['bilder']
  const uebersprungen = liste('inhalte').length + liste('bilder').length - inhalte.length - bilder.length
  return { app: 'my-novels', format: FORMAT, erstelltAm: String(roh.erstelltAm), schluesselpakete, inhalte, bilder, uebersprungen }
}

const istObjekt = (w: unknown): w is Record<string, unknown> => typeof w === 'object' && w !== null && !Array.isArray(w)

/** Ergibt undefined, wenn das Bild noch nicht auf diesem Gerät ist. */
export async function leseBild(id: string, datenbank: AppDatenbank = db): Promise<Uint8Array | undefined> {
  // Gelingt das Nachladen nicht, liefert Dexie Cloud statt der Bytes nur einen Verweis.
  const geheim = (await datenbank.bilder.get(id))?.geheim
  return geheim instanceof Uint8Array ? geheim : undefined
}

export function alsBase64(bytes: Uint8Array): string {
  if (!(bytes instanceof Uint8Array)) throw new VerstaendlicherFehler('Ein Teil der Daten ist noch nicht auf diesem Gerät. Bitte warte auf den Abgleich.')
  let binaer = ''
  // In Stücken, weil fromCharCode nur begrenzt viele Argumente verträgt.
  for (let i = 0; i < bytes.length; i += 0x8000) binaer += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binaer)
}
