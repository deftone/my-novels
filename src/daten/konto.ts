import type { DXCAlert, DXCUserInteraction, SyncState, UserLogin } from 'dexie-cloud-addon'
import { db } from './db'

/** Was Dexie Cloud gerade vom Menschen wissen will, zum Beispiel die Mailadresse oder den Code. */
export const rueckfragen = db.cloud.userInteraction
export const benutzer = db.cloud.currentUser
export const abgleichStand = db.cloud.syncState
/** Was der letzte vollständige Abgleich ergeben hat. */
export const grundabgleich = db.cloud.persistedSyncState

export type Rueckfrage = DXCUserInteraction

/** Fragt nach Mailadresse und Code. Ergibt false, wenn abgebrochen wurde. */
export async function anmelden(): Promise<boolean> {
  let abgebrochen = false
  const abo = rueckfragen.subscribe((frage) => {
    if (!frage) return
    const urspruenglich = frage.onCancel
    frage.onCancel = () => { abgebrochen = true; urspruenglich() }
  })
  try {
    await db.cloud.login({ grant_type: 'otp' })
    return true
  } catch (fehler) {
    if (abgebrochen) return false
    throw fehler
  } finally {
    abo.unsubscribe()
  }
}

/** Achtung: Leert alle Tabellen auf diesem Gerät, auch die, die nie abgeglichen werden. */
export async function abmelden(): Promise<void> {
  await db.cloud.logout()
}

/** iOS schreibt gern den ersten Buchstaben groß. Dieselbe Adresse soll trotzdem immer dasselbe Konto ergeben. */
export function bereinigeEingabe(art: 'email' | 'otp', eingabe: string): string {
  const ohneLeerraum = eingabe.replace(/\s/g, '')
  return art === 'email' ? ohneLeerraum.toLowerCase() : ohneLeerraum.toUpperCase()
}

/** Übersetzt die Meldungen von Dexie Cloud. */
export function meldungstext({ messageCode, messageParams, message }: DXCAlert): string {
  switch (messageCode) {
    case 'OTP_SENT': return `Der Code ist unterwegs an ${messageParams.email}. Tippe ihn hier ein und lass die App dabei offen. Falls in der E-Mail auch ein Link steht, benutze ihn nicht, er würde Safari statt der App öffnen.`
    case 'INVALID_OTP': return 'Der Code stimmt nicht oder ist abgelaufen.'
    case 'INVALID_EMAIL': return 'Das ist keine gültige Mailadresse.'
    case 'USER_NOT_REGISTERED':
    case 'USER_NOT_ACCEPTED': return 'Diese Mailadresse ist für MyNovels nicht freigeschaltet.'
    case 'USER_DEACTIVATED': return 'Dieses Konto ist abgeschaltet.'
    case 'LICENSE_LIMIT_REACHED':
    case 'NO_SEATS_AVAILABLE': return 'Es ist kein Platz für ein weiteres Konto frei.'
    case 'LOGOUT_CONFIRMATION': return `${messageParams.numUnsyncedChanges} Änderungen sind noch nicht abgeglichen und gehen beim Abmelden verloren.`
    default: return `Dexie Cloud meldet: ${message}`
  }
}

export function kontotext({ license }: Pick<UserLogin, 'license'>): string | undefined {
  if (license?.status === 'expired') return 'Die Testzeit dieses Kontos ist abgelaufen, es wird nicht mehr abgeglichen.'
  if (license?.status === 'deactivated') return 'Dieses Konto ist abgeschaltet, es wird nicht mehr abgeglichen.'
  if (license?.type === 'eval') return license.evalDaysLeft === undefined ? 'Testkonto' : `Testkonto, noch ${license.evalDaysLeft} aktive Tage`
  return undefined
}

export function standtext({ phase, status }: Pick<SyncState, 'phase' | 'status'>): string {
  if (phase === 'offline' || status === 'offline') return 'Offline'
  if (phase === 'error' || status === 'error') return 'Keine Verbindung zum Abgleich'
  if (phase === 'in-sync') return 'Verbunden'
  return 'Verbindung wird aufgebaut …'
}
