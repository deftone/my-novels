import { db, type AppDatenbank, type VerschlossenerInhalt } from './db'
import { VerstaendlicherFehler } from './fehler'
import { ladeGeraeteschluessel, ladeSchluesselsatz } from './schluessel'
import { entschluessele, EntschluesselungsFehler, verschluessele, type Geheimtext } from './verschluesselung'

/**
 * Der einzige Weg zu den Inhalten: verschlüsselt vor dem Speichern, entschlüsselt nach dem Lesen.
 * Verschlüsselt wird immer vor der Datenbank-Transaktion, denn IndexedDB beendet sie, sobald man auf anderes wartet.
 */

const TABELLE = 'inhalte'
const IV_BYTES = 12

/**
 * Dexie Cloud lagert Texte ab 32.768 Zeichen und Binärdaten ab 4 KB aus. Davon sind nur 1.000 Schreibvorgänge im Monat
 * frei, das reicht nicht, wenn lange Texte beim Tippen gespeichert werden. Stücke darunter bleiben im normalen Speicher.
 */
export const STUECK_ZEICHEN = 30_000

/** Mindestabstand in der Reihenfolge, wenn etwas unten angefügt wird. */
const ABSTAND = 1000

/** Unlesbare Inhalte bleiben gespeichert und werden als solche angezeigt, nie überschrieben oder gelöscht. */
export type Inhalt<T> = { id: string; angelegtAm: string } & ({ lesbar: true; wert: T } | { lesbar: false; grund: string })

/** Fügt unten an. */
export async function legeAb(gehoertZu: string, wert: unknown, datenbank: AppDatenbank = db): Promise<string> {
  const { schluessel, satzId } = await holeSchluessel(datenbank)
  const id = crypto.randomUUID()
  const geheim = verpacke(await verschluessele(schluessel, wert, { tabelle: TABELLE, id }))
  await datenbank.transaction('rw', datenbank.inhalte, async () => {
    const andere = await datenbank.inhalte.where({ gehoertZu }).toArray()
    // Die Uhrzeit sorgt dafür, dass zwei Geräte offline nicht dieselbe Zahl vergeben.
    const reihenfolge = Math.max(Date.now(), ...andere.map((a) => a.reihenfolge + ABSTAND))
    await datenbank.inhalte.add({ id, gehoertZu, angelegtAm: new Date().toISOString(), reihenfolge, satzId, geheim })
  })
  return id
}

/** Ändert einen Inhalt ausgehend vom gespeicherten Stand. Was sich nicht lesen lässt, wird nie überschrieben. */
export async function aendere<T>(id: string, neu: (bisher: T) => T, datenbank: AppDatenbank = db): Promise<void> {
  const { schluessel, satzId } = await holeSchluessel(datenbank)
  const satz = await datenbank.inhalte.get(id)
  if (!satz) throw new VerstaendlicherFehler('Das gibt es nicht mehr. Vielleicht wurde es auf einem anderen Gerät gelöscht.')
  const bisher = await oeffne<T>(schluessel, satz)
  if (!bisher.lesbar) throw new VerstaendlicherFehler(bisher.grund)
  const geheim = verpacke(await verschluessele(schluessel, neu(bisher.wert), { tabelle: TABELLE, id }))
  // Immer als Ganzes ersetzen, damit sich Änderungen von zwei Geräten nie vermischen.
  await datenbank.inhalte.update(id, { geheim, satzId })
}

/** Alle Inhalte einer Liste in ihrer Reihenfolge. Lässt sich mit useLiveQuery beobachten. */
export async function lies<T>(gehoertZu: string, datenbank: AppDatenbank = db): Promise<Inhalt<T>[]> {
  const [saetze, geraet] = await Promise.all([datenbank.inhalte.where({ gehoertZu }).toArray(), ladeGeraeteschluessel(datenbank)])
  if (!geraet) return []
  saetze.sort((a, b) => a.reihenfolge - b.reihenfolge || a.id.localeCompare(b.id))
  // Promise.resolve, damit useLiveQuery auch das Warten auf die Web Crypto API verträgt.
  return Promise.resolve(Promise.all(saetze.map((satz) => oeffne<T>(geraet.schluessel, satz))))
}

export async function entferne(id: string, datenbank: AppDatenbank = db): Promise<void> {
  await datenbank.inhalte.delete(id)
}

async function oeffne<T>(schluessel: CryptoKey, { id, angelegtAm, geheim }: VerschlossenerInhalt): Promise<Inhalt<T>> {
  try {
    return { id, angelegtAm, lesbar: true, wert: await entschluessele<T>(schluessel, packeAus(geheim), { tabelle: TABELLE, id }) }
  } catch (fehler) {
    const grund = fehler instanceof EntschluesselungsFehler ? fehler.message : 'Dieser Inhalt ist beschädigt. Er bleibt unverändert gespeichert.'
    return { id, angelegtAm, lesbar: false, grund }
  }
}

async function holeSchluessel(datenbank: AppDatenbank) {
  const [geraet, satz] = await Promise.all([ladeGeraeteschluessel(datenbank), ladeSchluesselsatz(datenbank)])
  // Nur mit dem Schlüssel schreiben, auf den sich alle Geräte geeinigt haben.
  if (!geraet || geraet.satzId !== satz?.id) throw new VerstaendlicherFehler('Dieses Gerät ist noch nicht freigeschaltet. Bitte gib zuerst das Geheimwort ein.')
  return geraet
}

// --- Speicherform: Fassung (1 Byte), IV (12 Byte), Daten, zusammen als Base64 ---

function verpacke({ fassung, iv, daten }: Geheimtext): string[] {
  const alles = new Uint8Array(1 + IV_BYTES + daten.length)
  alles[0] = fassung
  alles.set(iv, 1)
  alles.set(daten, 1 + IV_BYTES)

  // Je 3 Bytes werden 4 Zeichen. Bei einem Vielfachen von 3 lässt sich jedes Stück für sich umwandeln.
  const bytesJeStueck = (STUECK_ZEICHEN / 4) * 3
  const stuecke: string[] = []
  for (let i = 0; i < alles.length; i += bytesJeStueck) {
    stuecke.push(btoa(Array.from(alles.subarray(i, i + bytesJeStueck), (b) => String.fromCharCode(b)).join('')))
  }
  return stuecke
}

function packeAus(stuecke: string[]): Geheimtext {
  const text = stuecke.map((s) => atob(s)).join('')
  const alles = Uint8Array.from(text, (z) => z.charCodeAt(0))
  // Eine unbekannte Fassung lehnt entschluessele ab.
  return { fassung: alles[0] as 1, iv: alles.slice(1, 1 + IV_BYTES), daten: alles.slice(1 + IV_BYTES) }
}
