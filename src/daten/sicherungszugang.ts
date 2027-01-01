import Dexie, { type Table } from 'dexie'

/** Der Zugang zum privaten GitHub-Repository. Er gilt nur auf diesem Gerät. */
export interface GithubZugang {
  /** Es gibt höchstens einen Datensatz mit dieser festen ID. */
  id: 'haupt'
  repository: string
  /** Geheim. Steht nie in Sicherungen, Meldungen oder Protokollen. */
  token: string
  letzteSicherung?: string
  /** So viele Bilder waren bei der letzten Sicherung noch nicht auf diesem Gerät. */
  fehlendeBilder?: number
  /** Warum der letzte Versuch nicht geklappt hat. */
  fehler?: string
}

/**
 * Eine eigene Datenbank ohne Dexie Cloud: Der Token wird so nie abgeglichen,
 * und die Datenbank mit den Büchern bleibt unverändert.
 */
export class Zugangsdatenbank extends Dexie {
  github!: Table<GithubZugang, string>

  constructor(name = 'my-novels-sicherung') {
    super(name)
    this.version(1).stores({ github: 'id' })
  }
}

export const zugangsdb = new Zugangsdatenbank()

export function ladeZugang(zugaenge: Zugangsdatenbank = zugangsdb): Promise<GithubZugang | undefined> {
  return zugaenge.github.get('haupt')
}

/** Vergisst den Zugang auf diesem Gerät. Die Sicherungen auf GitHub bleiben. */
export function trenne(zugaenge: Zugangsdatenbank = zugangsdb): Promise<void> {
  return zugaenge.github.delete('haupt')
}
