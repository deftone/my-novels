import { ABGLEICH_ADRESSE, db, type AppDatenbank, type Geraeteschluessel, type Schluesselsatz } from './db'
import { VerstaendlicherFehler } from './fehler'
import { legeSchluesselAn, oeffnePaket, type Schluesselart } from './verschluesselung'

/**
 * abgemeldet: Erst anmelden.
 * wartet: Es ist noch nicht sicher, ob es schon einen Schlüssel gibt.
 * neu: Es gibt noch keinen, hier wird das Geheimwort festgelegt.
 * gesperrt: Es gibt einen, dieses Gerät braucht noch Geheimwort oder Wiederherstellungscode.
 * offen: Dieses Gerät kann lesen und schreiben.
 */
export type Schluesselstand = 'abgemeldet' | 'wartet' | 'neu' | 'gesperrt' | 'offen'

export function bestimmeStand({ angemeldet, abgeglichen, satz, geraet }: {
  angemeldet: boolean
  /** Der Abgleich ist für genau dieses Konto mindestens einmal durchgelaufen. */
  abgeglichen: boolean
  satz: Schluesselsatz | undefined
  geraet: Geraeteschluessel | undefined
}): Schluesselstand {
  if (!angemeldet) return 'abgemeldet'
  if (satz) return geraet?.satzId === satz.id ? 'offen' : 'gesperrt'
  return abgeglichen ? 'neu' : 'wartet'
}

/** Sollten doch einmal zwei entstehen, einigen sich alle Geräte auf den älteren. Gelöscht wird keiner. */
export async function ladeSchluesselsatz(datenbank: AppDatenbank = db): Promise<Schluesselsatz | undefined> {
  const alle = await datenbank.schluesselpakete.toArray()
  return alle.sort((a, b) => a.angelegtAm.localeCompare(b.angelegtAm) || a.id.localeCompare(b.id))[0]
}

export function ladeGeraeteschluessel(datenbank: AppDatenbank = db): Promise<Geraeteschluessel | undefined> {
  return datenbank.geraeteschluessel.get('daten')
}

// --- Erstes Gerät ---

export interface Vorbereitung {
  /** Nur anzeigen, nie speichern. */
  wiederherstellungscode: string
  satz: Schluesselsatz
  schluessel: CryptoKey
}

/** Erzeugt alles im Arbeitsspeicher. Gespeichert wird erst, wenn der Code auf Papier steht. */
export async function bereiteVor(geheimwort: string): Promise<Vorbereitung> {
  const { schluessel, wiederherstellungscode, pakete } = await legeSchluesselAn(geheimwort)
  return { schluessel, wiederherstellungscode, satz: { id: crypto.randomUUID(), angelegtAm: new Date().toISOString(), pakete } }
}

/** Was wir vom Abgleich brauchen. Tests setzen hier einen erfundenen Server ein. */
export interface Server {
  holeNeuestes(): Promise<void>
  /** Fragt direkt beim Server, ohne den Umweg über die Datenbank auf dem Gerät. */
  hatSchluessel(): Promise<boolean>
}

/** Speichert nur, wenn sicher noch kein Schlüssel existiert. Im Zweifel bricht es ab. */
export async function speichereNeuenSchluessel({ satz, schluessel }: Vorbereitung, datenbank: AppDatenbank = db, server: Server = dexieCloudServer): Promise<void> {
  await server.holeNeuestes()
  const imAbgleich = await server.hatSchluessel()
  await datenbank.transaction('rw', datenbank.schluesselpakete, datenbank.geraeteschluessel, async () => {
    if (await datenbank.schluesselpakete.count() > 0) {
      throw new VerstaendlicherFehler('Auf einem anderen Gerät wurde schon ein Geheimwort festgelegt. Bitte gib hier dieses ein. Den Code von eben kannst du wegwerfen.')
    }
    if (imAbgleich) {
      throw new VerstaendlicherFehler('Es gibt schon ein Geheimwort, dieses Gerät hat es aber noch nicht erhalten. Melde dich hier ab und wieder an. Den Code von eben kannst du wegwerfen.')
    }
    await datenbank.schluesselpakete.add(satz)
    await datenbank.geraeteschluessel.put({ id: 'daten', satzId: satz.id, schluessel })
  })
}

// --- Weitere Geräte ---

/** Öffnet dieses Gerät mit Geheimwort oder Wiederherstellungscode. */
export async function schalteFrei(art: Schluesselart, geheimnis: string, datenbank: AppDatenbank = db): Promise<void> {
  const satz = await ladeSchluesselsatz(datenbank)
  const paket = satz?.pakete.find((p) => p.art === art)
  if (!satz || !paket) throw new VerstaendlicherFehler('Auf diesem Gerät ist noch kein Schlüssel angekommen. Bitte warte auf den Abgleich.')
  const schluessel = await oeffnePaket(paket, geheimnis)
  await datenbank.geraeteschluessel.put({ id: 'daten', satzId: satz.id, schluessel })
}

// --- Dexie Cloud ---

const FRIST_MS = 20_000
const KEINE_VERBINDUNG = 'Ein neues Geheimwort geht nur mit Internet, damit nicht zwei entstehen. Bitte prüfe die Verbindung und versuche es noch einmal.'

const dexieCloudServer: Server = {
  async holeNeuestes() {
    let wecker: ReturnType<typeof setTimeout> | undefined
    const zuSpaet = new Promise<never>((_, ablehnen) => { wecker = setTimeout(() => ablehnen(new Error('Frist')), FRIST_MS) })
    try {
      await Promise.race([db.cloud.sync({ purpose: 'pull', wait: true }), zuSpaet])
    } catch {
      throw new VerstaendlicherFehler(KEINE_VERBINDUNG)
    } finally {
      clearTimeout(wecker)
    }
  },

  async hatSchluessel() {
    let antwort: Response
    try {
      antwort = await fetch(`${ABGLEICH_ADRESSE}/my/schluesselpakete`, {
        headers: { Authorization: `Bearer ${db.cloud.currentUser.value.accessToken}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(FRIST_MS),
      })
    } catch {
      throw new VerstaendlicherFehler(KEINE_VERBINDUNG)
    }
    return werteAntwortAus(antwort.status, await antwort.text())
  },
}

/** Nur eine eindeutige Antwort zählt als „nein“. Alles andere bricht das Anlegen ab. */
export function werteAntwortAus(status: number, text: string): boolean {
  // Kennt der Server die Tabelle noch nicht, kann darin auch nichts stehen.
  if (status === 422 && text.startsWith("Primary key for table 'schluesselpakete' not known")) return false
  if (status === 200) {
    try {
      const liste: unknown = JSON.parse(text)
      if (Array.isArray(liste)) return liste.length > 0
    } catch { /* unten melden */ }
  }
  throw new VerstaendlicherFehler(`Der Server hat unerwartet geantwortet (${status}). Es wurde nichts gespeichert, bitte versuche es später noch einmal.`)
}
