import type { Ausschnitt } from './ausschnitt'
import { db, type AppDatenbank, type VerschlossenerInhalt } from './db'
import { VerstaendlicherFehler } from './fehler'
import { nacheinander } from './nacheinander'
import { ladeGeraeteschluessel, ladeSchluesselsatz } from './schluessel'
import {
  entschluessele, entschluesseleBytes, EntschluesselungsFehler, verschluessele, verschluesseleBytes, type Bytes, type Geheimtext,
} from './verschluesselung'

/**
 * Der einzige Weg zu den Inhalten: verschlüsselt vor dem Speichern, entschlüsselt nach dem Lesen.
 * Verschlüsselt wird immer vor der Datenbank-Transaktion, denn IndexedDB beendet sie, sobald man auf anderes wartet.
 */

const TABELLE = 'inhalte'
const BILDER = 'bilder'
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
export function aendere<T>(id: string, neu: (bisher: T) => T, datenbank: AppDatenbank = db): Promise<void> {
  // Änderungen am selben Inhalt nacheinander: Sonst gingen beide vom alten Stand aus und die zweite nähme die erste zurück.
  return nacheinander(id, () => aendereJetzt(id, neu, datenbank))
}

async function aendereJetzt<T>(id: string, neu: (bisher: T) => T, datenbank: AppDatenbank): Promise<void> {
  const { schluessel, satzId } = await holeSchluessel(datenbank)
  const satz = await datenbank.inhalte.get(id)
  if (!satz) throw new VerstaendlicherFehler('Das gibt es nicht mehr. Vielleicht wurde es auf einem anderen Gerät gelöscht.')
  const bisher = await oeffne<T>(schluessel, satz)
  if (!bisher.lesbar) throw new VerstaendlicherFehler(bisher.grund)
  const geheim = verpacke(await verschluessele(schluessel, neu(bisher.wert), { tabelle: TABELLE, id }))
  // Immer als Ganzes ersetzen, damit sich Änderungen von zwei Geräten nie vermischen.
  await datenbank.inhalte.update(id, { geheim, satzId })
}

/**
 * Alle Inhalte einer Liste in ihrer Reihenfolge. Lässt sich mit useLiveQuery beobachten.
 * `bekannt` merkt sich Entschlüsseltes für das nächste Mal, nur für Listen, deren Inhalte sich nie ändern.
 */
export async function lies<T>(gehoertZu: string, datenbank: AppDatenbank = db, bekannt?: Map<string, Inhalt<T>>): Promise<Inhalt<T>[]> {
  const [saetze, geraet] = await Promise.all([datenbank.inhalte.where({ gehoertZu }).toArray(), ladeGeraeteschluessel(datenbank)])
  if (!geraet) return []
  saetze.sort(nachReihenfolge)
  // Promise.resolve, damit useLiveQuery auch das Warten auf die Web Crypto API verträgt.
  return Promise.resolve(Promise.all(saetze.map(async (satz) => {
    const inhalt = bekannt?.get(satz.id) ?? await oeffne<T>(geraet.schluessel, satz)
    if (inhalt.lesbar) bekannt?.set(satz.id, inhalt)
    return inhalt
  })))
}

/** Auf allen Geräten gleich, auch wenn zwei Einträge einmal dieselbe Zahl haben. */
const nachReihenfolge = (a: VerschlossenerInhalt, b: VerschlossenerInhalt) => a.reihenfolge - b.reihenfolge || a.id.localeCompare(b.id)

/** Setzt einen Inhalt hinter einen anderen derselben Liste, ohne `nachId` ganz nach oben. */
export async function verschiebe(gehoertZu: string, id: string, nachId: string | undefined, datenbank: AppDatenbank = db): Promise<void> {
  await datenbank.transaction('rw', datenbank.inhalte, async () => {
    const alle = (await datenbank.inhalte.where({ gehoertZu }).toArray()).sort(nachReihenfolge)
    const satz = alle.find((s) => s.id === id)
    const andere = alle.filter((s) => s.id !== id)
    const stelle = nachId === undefined ? 0 : andere.findIndex((s) => s.id === nachId) + 1
    if (!satz || (nachId !== undefined && stelle === 0)) {
      throw new VerstaendlicherFehler('Die Liste hat sich gerade geändert. Bitte verschiebe noch einmal.')
    }
    const davor = andere[stelle - 1]?.reihenfolge
    const danach = andere[stelle]?.reihenfolge
    if (davor === undefined && danach === undefined) return
    const neu = davor === undefined ? danach! - ABSTAND : danach === undefined ? davor + ABSTAND : (davor + danach) / 2
    if ((davor === undefined || davor < neu) && (danach === undefined || neu < danach)) {
      await datenbank.inhalte.update(id, { reihenfolge: neu })
      return
    }
    // Zwischen den beiden ist kein Platz mehr: alle mit gleichem Abstand neu verteilen.
    andere.splice(stelle, 0, satz)
    const anfang = alle[0]!.reihenfolge
    for (const [i, s] of andere.entries()) await datenbank.inhalte.update(s.id, { reihenfolge: anfang + i * ABSTAND })
  })
}

export async function gibtEs(id: string, datenbank: AppDatenbank = db): Promise<boolean> {
  return (await datenbank.inhalte.get(id)) !== undefined
}

/** Löscht einen Inhalt samt allem, was darunter liegt, also Texte und Bilder, deren `gehoertZu` mit „pfad/“ beginnt. */
export async function entferneMitAllem(id: string, pfad: string, datenbank: AppDatenbank = db): Promise<void> {
  await datenbank.transaction('rw', datenbank.inhalte, datenbank.bilder, async () => {
    for (const tabelle of [datenbank.inhalte, datenbank.bilder]) {
      await tabelle.bulkDelete(await tabelle.where('gehoertZu').startsWith(`${pfad}/`).primaryKeys())
    }
    await datenbank.inhalte.delete(id)
  })
}

/**
 * Ersetzt jeden Inhalt durch die angegebenen neuen, ohne neue wird er nur gelöscht. Sie stehen in der Liste an seiner Stelle.
 * Nur für Inhalte, unter denen nichts weiter liegt. Die Rückgabe stellt den alten Stand mit denselben IDs wieder her.
 */
export async function ersetze(neu: ReadonlyMap<string, { id: string; wert: unknown }[]>, datenbank: AppDatenbank = db): Promise<() => Promise<void>> {
  const { schluessel, satzId } = await holeSchluessel(datenbank)
  const verpackt = new Map<string, { id: string; geheim: string[] }[]>()
  for (const [alteId, inhalte] of neu) {
    verpackt.set(alteId, await Promise.all(inhalte.map(async ({ id, wert }) => ({ id, geheim: verpacke(await verschluessele(schluessel, wert, { tabelle: TABELLE, id })) }))))
  }
  const alteIds = [...neu.keys()]
  const saetze = await datenbank.transaction('rw', datenbank.inhalte, async () => {
    // Was ein anderes Gerät inzwischen gelöscht hat, bleibt gelöscht und bekommt auch keinen Ersatz.
    const da = (await datenbank.inhalte.bulkGet(alteIds)).filter((s) => s !== undefined)
    await datenbank.inhalte.bulkDelete(alteIds)
    await datenbank.inhalte.bulkAdd(da.flatMap(({ id: alteId, gehoertZu, angelegtAm, reihenfolge }) =>
      verpackt.get(alteId)!.map(({ id, geheim }) => ({ id, gehoertZu, angelegtAm, reihenfolge, satzId, geheim }))))
    // Nur die eigenen Felder, Dexie Cloud hängt noch welche an.
    return da.map(({ id, gehoertZu, angelegtAm, reihenfolge, satzId, geheim }) => ({ id, gehoertZu, angelegtAm, reihenfolge, satzId, geheim }))
  })
  return () => datenbank.transaction('rw', datenbank.inhalte, async () => {
    await datenbank.inhalte.bulkDelete([...neu.values()].flat().map((n) => n.id))
    const vorhanden = await datenbank.inhalte.bulkGet(saetze.map((s) => s.id))
    await datenbank.inhalte.bulkAdd(saetze.filter((_, k) => !vorhanden[k]))
  })
}

// --- Bilder ---

export type Bildstand = { id: string; bild: Blob; ausschnitt?: Ausschnitt } | { id: string; fehlt: string }

/** Legt ein Bild ab und entfernt das bisherige an derselben Stelle. Ergibt die ID des neuen Bildes. */
export async function ersetzeBild(gehoertZu: string, bild: Blob, datenbank: AppDatenbank = db): Promise<string> {
  const { schluessel, satzId } = await holeSchluessel(datenbank)
  const id = crypto.randomUUID()
  const geheim = alsBytes(await verschluesseleBytes(schluessel, new Uint8Array(await bild.arrayBuffer()), { tabelle: BILDER, id }))
  await datenbank.transaction('rw', datenbank.bilder, async () => {
    const alte = await datenbank.bilder.where({ gehoertZu }).primaryKeys()
    await datenbank.bilder.add({ id, gehoertZu, angelegtAm: new Date().toISOString(), satzId, geheim })
    await datenbank.bilder.bulkDelete(alte)
  })
  return id
}

/** Gilt nur für genau dieses Bild. Nach einem Bildwechsel zählt ein alter Ausschnitt deshalb nicht mehr. */
interface Ausschnittsatz extends Ausschnitt {
  bildId: string
  geaendert: number
}

/** Beginnt mit der Stelle des Bildes, damit der Ausschnitt mit dem Buch oder Charakter gelöscht wird. */
const ausschnittstelle = (gehoertZu: string) => `${gehoertZu}/ausschnitt`

/** Speichert, welcher Teil des Bildes zu sehen ist. Das Bild selbst wird dafür nicht noch einmal übertragen. */
export function setzeAusschnitt(gehoertZu: string, bildId: string, { x, y, zoom }: Ausschnitt, datenbank: AppDatenbank = db): Promise<void> {
  const stelle = ausschnittstelle(gehoertZu)
  // Nacheinander, sonst legten zwei schnelle Änderungen zwei Datensätze an.
  return nacheinander(stelle, async () => {
    if (!(await datenbank.bilder.where({ gehoertZu }).primaryKeys()).includes(bildId)) {
      throw new VerstaendlicherFehler('Dieses Bild gibt es nicht mehr. Vielleicht wurde es auf einem anderen Gerät geändert.')
    }
    const neu = { bildId, x, y, zoom }
    const vorhanden = (await lies<Ausschnittsatz>(stelle, datenbank)).find((s) => s.lesbar)
    if (vorhanden) await aendere<Ausschnittsatz>(vorhanden.id, (s) => ({ ...s, ...neu, geaendert: Math.max(Date.now(), s.geaendert + 1) }), datenbank)
    else await legeAb(stelle, { ...neu, geaendert: Date.now() } satisfies Ausschnittsatz, datenbank)
  })
}

/** Haben zwei Geräte offline je einen angelegt, gilt der zuletzt geänderte. */
async function ladeAusschnitt(gehoertZu: string, bildId: string, datenbank: AppDatenbank): Promise<Ausschnitt | undefined> {
  const passende = (await lies<Ausschnittsatz>(ausschnittstelle(gehoertZu), datenbank)).flatMap((s) => s.lesbar && s.wert.bildId === bildId ? [s.wert] : [])
  const wert = passende.sort((a, b) => b.geaendert - a.geaendert)[0]
  return wert && { x: wert.x, y: wert.y, zoom: wert.zoom }
}

export async function entferneBild(gehoertZu: string, datenbank: AppDatenbank = db): Promise<void> {
  await datenbank.transaction('rw', datenbank.bilder, async () => {
    await datenbank.bilder.bulkDelete(await datenbank.bilder.where({ gehoertZu }).primaryKeys())
  })
}

/** Wartet anders als ladeBild nie auf das Herunterladen. */
export async function hatBild(gehoertZu: string, datenbank: AppDatenbank = db): Promise<boolean> {
  return (await datenbank.bilder.where({ gehoertZu }).count()) > 0
}

/**
 * Ergibt undefined, wenn es kein Bild gibt. Haben zwei Geräte offline je eines gewählt, gilt das neuere.
 * Auf einem anderen Gerät kommt erst der Datensatz an und kurz darauf das Bild selbst, so lange „fehlt“ es.
 */
export async function ladeBild(gehoertZu: string, datenbank: AppDatenbank = db): Promise<Bildstand | undefined> {
  const geraet = await ladeGeraeteschluessel(datenbank)
  if (!geraet) return undefined
  // Erst nur die Schlüssel lesen: Schlägt danach das Herunterladen fehl, wissen wir trotzdem, dass es ein Bild gibt.
  const ids = await datenbank.bilder.where({ gehoertZu }).primaryKeys()
  if (ids.length === 0) return undefined
  let id = ids[0]!
  try {
    const saetze = (await datenbank.bilder.bulkGet(ids)).filter((s) => s !== undefined)
    const satz = saetze.sort((a, b) => b.angelegtAm.localeCompare(a.angelegtAm) || b.id.localeCompare(a.id))[0]
    if (!satz) return undefined
    id = satz.id
    if (!(satz.geheim instanceof Uint8Array)) return { id, fehlt: 'Das Bild ist noch unterwegs.' }
    // Vor dem Entschlüsseln lesen: Danach bemerkt useLiveQuery nicht mehr, welche Daten zur Anzeige gehören.
    const ausschnitt = await ladeAusschnitt(gehoertZu, id, datenbank)
    const bytes = await entschluesseleBytes(geraet.schluessel, ausBytes(satz.geheim), { tabelle: BILDER, id })
    return { id, bild: new Blob([bytes], { type: 'image/jpeg' }), ausschnitt }
  } catch (fehler) {
    return { id, fehlt: fehler instanceof EntschluesselungsFehler ? fehler.message : 'Das Bild ist noch unterwegs.' }
  }
}

/** Prüft einen Satz aus einer Sicherung mit dem Schlüssel dieses Geräts, ohne ihn zu speichern. */
export async function oeffneGesicherten<T>(satz: VerschlossenerInhalt, datenbank: AppDatenbank = db): Promise<Inhalt<T>> {
  return oeffne<T>((await holeSchluessel(datenbank)).schluessel, satz)
}

export async function istBildLesbar(id: string, geheim: Bytes, datenbank: AppDatenbank = db): Promise<boolean> {
  const { schluessel } = await holeSchluessel(datenbank)
  return entschluesseleBytes(schluessel, ausBytes(geheim), { tabelle: BILDER, id }).then(() => true, () => false)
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

// --- Speicherform: Fassung (1 Byte), IV (12 Byte), Daten, zusammen. Texte als Base64, Bilder als Bytes ---

function alsBytes({ fassung, iv, daten }: Geheimtext): Bytes {
  const alles = new Uint8Array(1 + IV_BYTES + daten.length)
  alles[0] = fassung
  alles.set(iv, 1)
  alles.set(daten, 1 + IV_BYTES)
  return alles
}

function ausBytes(alles: Bytes): Geheimtext {
  // Eine unbekannte Fassung lehnt entschluessele ab.
  return { fassung: alles[0] as 1, iv: alles.slice(1, 1 + IV_BYTES), daten: alles.slice(1 + IV_BYTES) }
}

function verpacke(geheimtext: Geheimtext): string[] {
  const alles = alsBytes(geheimtext)
  // Je 3 Bytes werden 4 Zeichen. Bei einem Vielfachen von 3 lässt sich jedes Stück für sich umwandeln.
  const bytesJeStueck = (STUECK_ZEICHEN / 4) * 3
  const stuecke: string[] = []
  for (let i = 0; i < alles.length; i += bytesJeStueck) {
    stuecke.push(btoa(Array.from(alles.subarray(i, i + bytesJeStueck), (b) => String.fromCharCode(b)).join('')))
  }
  return stuecke
}

function packeAus(stuecke: string[]): Geheimtext {
  return ausBytes(Uint8Array.from(stuecke.map((s) => atob(s)).join(''), (z) => z.charCodeAt(0)))
}
