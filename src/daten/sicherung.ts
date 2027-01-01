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
