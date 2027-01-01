import Dexie, { type Table } from 'dexie'

/** Zur Auswahl stehende Abstände in Tagen, der erste ist voreingestellt. */
export const ABSTAENDE = [7, 14, 30] as const
export type Abstand = (typeof ABSTAENDE)[number]
const TAG_MS = 24 * 60 * 60 * 1000

/** Der Zugang zum privaten GitHub-Repository. Er gilt nur auf diesem Gerät. */
export interface GithubZugang {
  /** Es gibt höchstens einen Datensatz mit dieser festen ID. */
  id: 'haupt'
  repository: string
  /** Geheim. Steht nie in Sicherungen, Meldungen oder Protokollen. */
  token: string
  letzteSicherung?: string
  /** Nach so vielen Tagen sichert die App beim Öffnen von selbst. */
  alleTage?: Abstand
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

export async function setzeAbstand(alleTage: Abstand, zugaenge: Zugangsdatenbank = zugangsdb): Promise<void> {
  await zugaenge.github.update('haupt', { alleTage })
}

export function abstandVon(zugang: GithubZugang): Abstand {
  return ABSTAENDE.find((a) => a === zugang.alleTage) ?? ABSTAENDE[0]
}

/** Erst nach der ersten Sicherung von Hand. So überschreibt ein frisch eingerichtetes Gerät nichts von selbst. */
export function istFaellig(zugang: GithubZugang | undefined, jetzt: Date): boolean {
  return !!zugang?.letzteSicherung && jetzt.getTime() >= Date.parse(zugang.letzteSicherung) + abstandVon(zugang) * TAG_MS
}

/** Ob die Startseite darauf hinweisen soll. Ein einzelner Fehlversuch, etwa ohne Internet, ist noch kein Grund. */
export function klemmt(zugang: GithubZugang | undefined, jetzt: Date): boolean {
  return !!zugang?.fehler && istFaellig(zugang, new Date(jetzt.getTime() - 2 * TAG_MS))
}

/** Vergisst den Zugang auf diesem Gerät. Die Sicherungen auf GitHub bleiben. */
export function trenne(zugaenge: Zugangsdatenbank = zugangsdb): Promise<void> {
  return zugaenge.github.delete('haupt')
}
