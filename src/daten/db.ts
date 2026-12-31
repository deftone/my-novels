import Dexie, { type Table } from 'dexie'

/** Vorläufiger Eintrag zum Ausprobieren. */
export interface Testeintrag {
  id: string
  text: string
  erstelltAm: string
}

/**
 * Die lokale Datenbank im Browser. Seiten greifen nie direkt darauf zu, sondern nur über die Funktionen in src/daten.
 *
 * Der Name darf sich nie ändern, sonst findet die App ihre Daten nicht wieder.
 * Bestehende version()-Einträge bleiben, wie sie sind. Neues kommt in eine neue Version.
 */
export class AppDatenbank extends Dexie {
  /** Unverschlüsselt und nur auf diesem Gerät. Darf nie abgeglichen werden. */
  testliste!: Table<Testeintrag, string>

  constructor(name = 'my-novels') {
    super(name)
    this.version(1).stores({ testliste: 'id, erstelltAm' })
  }
}

export const db = new AppDatenbank()
