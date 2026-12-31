/**
 * Verschlüsselung der Inhalte, nur mit der Web Crypto API des Browsers.
 *
 * Ein zufälliger Datenschlüssel verschlüsselt alle Inhalte. Er selbst liegt zweimal verpackt vor:
 * einmal mit dem Geheimwort, einmal mit dem Wiederherstellungscode. Eines von beiden genügt zum Öffnen.
 *
 * Fehlermeldungen enthalten nie Geheimwort, Code, Schlüssel oder Inhalte.
 */

import { VerstaendlicherFehler } from './fehler'

export const RUNDEN = 600_000
export const MINDESTLAENGE_GEHEIMWORT = 16
const ABLEITUNG = 'PBKDF2-SHA-256'
const IV_BYTES = 12
const SALT_BYTES = 16

/** Ohne I, L, O und U, damit man beim Abschreiben nichts verwechselt. 32 Zeichen, also 5 Bit pro Zeichen. */
const CODE_ZEICHEN = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
/** 28 Zeichen mal 5 Bit ergeben 140 Bit Zufall. */
const CODE_LAENGE = 28

export type Bytes = Uint8Array<ArrayBuffer>

/** So steht ein Inhalt in der Datenbank. */
export interface Geheimtext {
  /** Fassung des Verfahrens, falls es sich einmal ändert. */
  fassung: 1
  iv: Bytes
  daten: Bytes
}

/** Wohin ein Geheimtext gehört. An anderer Stelle lässt er sich nicht öffnen. */
export interface Ort {
  tabelle: string
  id: string
}

export type Schluesselart = 'geheimwort' | 'wiederherstellungscode'

/** Der verpackte Datenschlüssel. Darf abgeglichen werden, ohne Geheimwort oder Code ist er nutzlos. */
export interface Schluesselpaket extends Geheimtext {
  art: Schluesselart
  ableitung: typeof ABLEITUNG
  runden: number
  salt: Bytes
}

/** Falsches Geheimwort oder veränderte Daten. Beides lässt sich nicht unterscheiden. */
export class EntschluesselungsFehler extends VerstaendlicherFehler {
  override name = 'EntschluesselungsFehler'
}

// --- Schlüssel anlegen und öffnen ---

/** Nur aufrufen, wenn sicher noch kein Schlüssel existiert, sonst gibt es zwei. */
export async function legeSchluesselAn(geheimwort: string): Promise<{
  schluessel: CryptoKey
  wiederherstellungscode: string
  pakete: Schluesselpaket[]
}> {
  const einwand = pruefeGeheimwort(geheimwort)
  if (einwand) throw new VerstaendlicherFehler(einwand)

  const wiederherstellungscode = erzeugeWiederherstellungscode()
  const roh = zufall(32)
  try {
    const [schluessel, ...pakete] = await Promise.all([
      alsDatenschluessel(roh),
      verpacke(roh, 'geheimwort', geheimwort),
      verpacke(roh, 'wiederherstellungscode', wiederherstellungscode),
    ])
    return { schluessel, wiederherstellungscode, pakete }
  } finally {
    // Der lesbare Schlüssel soll nicht länger als nötig im Speicher stehen.
    roh.fill(0)
  }
}

/** Holt den Datenschlüssel aus einem Paket, je nach Art mit Geheimwort oder Wiederherstellungscode. */
export async function oeffnePaket(paket: Schluesselpaket, geheimnis: string): Promise<CryptoKey> {
  if (paket.fassung !== 1 || paket.ableitung !== ABLEITUNG || !(paket.runden >= RUNDEN)) {
    throw new EntschluesselungsFehler('Dieses Schlüsselpaket kennt die App nicht. Vielleicht braucht sie ein Update.')
  }
  const huelle = await leiteAb(geheimnis, paket)
  let roh: Bytes
  try {
    roh = new Uint8Array(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: paket.iv, additionalData: paketZusatz(paket) }, huelle, paket.daten,
    ))
  } catch {
    throw new EntschluesselungsFehler(paket.art === 'geheimwort'
      ? 'Das Geheimwort stimmt nicht.'
      : 'Der Wiederherstellungscode stimmt nicht.')
  }
  try {
    return await alsDatenschluessel(roh)
  } finally {
    roh.fill(0)
  }
}

async function verpacke(roh: Bytes, art: Schluesselart, geheimnis: string): Promise<Schluesselpaket> {
  const kopf = { fassung: 1, art, ableitung: ABLEITUNG, runden: RUNDEN, salt: zufall(SALT_BYTES) } as const
  const iv = zufall(IV_BYTES)
  const huelle = await leiteAb(geheimnis, kopf)
  const daten = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: paketZusatz(kopf) }, huelle, roh)
  return { ...kopf, iv, daten: new Uint8Array(daten) }
}

/** Macht aus Geheimwort oder Code einen Schlüssel. Die vielen Runden bremsen jeden, der Geheimwörter durchprobiert. */
async function leiteAb(geheimnis: string, { art, salt, runden }: Pick<Schluesselpaket, 'art' | 'salt' | 'runden'>): Promise<CryptoKey> {
  const einheitlich = art === 'geheimwort' ? vereinheitlicheGeheimwort(geheimnis) : vereinheitlicheCode(geheimnis)
  const basis = await crypto.subtle.importKey('raw', alsBytes(einheitlich), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: runden }, basis,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  )
}

/** Nicht exportierbar: Die App kann den Schlüssel benutzen, aber nicht mehr auslesen. */
const alsDatenschluessel = (roh: Bytes) => crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['encrypt', 'decrypt'])

// --- Inhalte ---

/** Verschlüsselt alles, was sich als JSON schreiben lässt. Jeder Aufruf ergibt einen anderen Geheimtext. */
export async function verschluessele(schluessel: CryptoKey, inhalt: unknown, ort: Ort): Promise<Geheimtext> {
  const text = JSON.stringify(inhalt)
  if (text === undefined) throw new TypeError('Dieser Inhalt lässt sich nicht speichern.')
  return verschluesseleBytes(schluessel, alsBytes(text), ort)
}

/** Für Bilder, die schon als Bytes vorliegen. */
export async function verschluesseleBytes(schluessel: CryptoKey, bytes: Bytes, ort: Ort): Promise<Geheimtext> {
  const iv = zufall(IV_BYTES)
  const daten = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: ortZusatz(ort) }, schluessel, bytes)
  return { fassung: 1, iv, daten: new Uint8Array(daten) }
}

/** Wirft einen EntschluesselungsFehler. Der gespeicherte Datensatz darf dann weder überschrieben noch gelöscht werden. */
export async function entschluessele<T>(schluessel: CryptoKey, geheimtext: Geheimtext, ort: Ort): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await entschluesseleBytes(schluessel, geheimtext, ort))) as T
}

export async function entschluesseleBytes(schluessel: CryptoKey, geheimtext: Geheimtext, ort: Ort): Promise<Bytes> {
  if (geheimtext.fassung !== 1) {
    throw new EntschluesselungsFehler('Dieser Inhalt stammt aus einer neueren Version der App. Bitte die App aktualisieren.')
  }
  try {
    return new Uint8Array(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: geheimtext.iv, additionalData: ortZusatz(ort) }, schluessel, geheimtext.daten,
    ))
  } catch {
    throw new EntschluesselungsFehler('Dieser Inhalt lässt sich nicht entschlüsseln. Er bleibt unverändert gespeichert.')
  }
}

// --- Geheimwort und Wiederherstellungscode ---

/** Ergibt den Grund, warum ein neues Geheimwort nicht taugt, sonst undefined. */
export function pruefeGeheimwort(geheimwort: string): string | undefined {
  const einheitlich = vereinheitlicheGeheimwort(geheimwort)
  if (einheitlich.length < MINDESTLAENGE_GEHEIMWORT) {
    return `Das Geheimwort ist zu kurz. Nimm am besten vier zufällige Wörter, zusammen mindestens ${MINDESTLAENGE_GEHEIMWORT} Zeichen.`
  }
  if (new Set(einheitlich).size < 6) return 'Das Geheimwort ist zu einfach. Nimm am besten vier zufällige Wörter.'
  return undefined
}

/** iOS schreibt gern den ersten Buchstaben groß oder hängt ein Leerzeichen an. Das soll nicht stören. */
const vereinheitlicheGeheimwort = (eingabe: string) => eingabe.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ')

/** Zum Beispiel „7K2M-…“, in Vierergruppen zum Abschreiben. */
export function erzeugeWiederherstellungscode(): string {
  // 256 ist durch 32 teilbar, deshalb kommt jedes Zeichen gleich oft vor.
  const zeichen = Array.from(zufall(CODE_LAENGE), (b) => CODE_ZEICHEN[b % 32]).join('')
  return zeichen.match(/.{4}/g)!.join('-')
}

/** Kleinbuchstaben, Striche und Leerzeichen sind egal, ebenso die Verwechslungen O/0 und I/L/1. */
const vereinheitlicheCode = (eingabe: string) =>
  eingabe.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '')

// --- Kleine Helfer ---

const zufall = (laenge: number): Bytes => crypto.getRandomValues(new Uint8Array(laenge))
const alsBytes = (text: string): Bytes => new TextEncoder().encode(text)

// Zusatzdaten (AAD) stehen nicht im Geheimtext, werden aber mitgeprüft: Weicht etwas ab, schlägt das Öffnen fehl.
const ortZusatz = ({ tabelle, id }: Ort) => alsBytes(JSON.stringify(['my-novels', 'inhalt', 1, tabelle, id]))
const paketZusatz = ({ art, ableitung, runden }: Pick<Schluesselpaket, 'art' | 'ableitung' | 'runden'>) =>
  alsBytes(JSON.stringify(['my-novels', 'schluessel', 1, art, ableitung, runden]))
