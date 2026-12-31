import Dexie, { type Table } from 'dexie'
import dexieCloud from 'dexie-cloud-addon'

/** Vorläufiger Eintrag zum Ausprobieren. */
export interface Testeintrag {
  id: string
  text: string
  erstelltAm: string
}

/** Adresse der Datenbank bei Dexie Cloud. Sie ist nicht geheim, der Zugang läuft über die Anmeldung. */
const ABGLEICH_ADRESSE = 'https://zxzsm7szn.dexie.cloud'

/** Diese Tabellen verlassen das Gerät nie. Alle anderen werden abgeglichen und dürfen nur Verschlüsseltes enthalten. */
export const NUR_AUF_DIESEM_GERAET = ['testliste']

/**
 * Die Datenbank im Browser. Seiten greifen nie direkt darauf zu, sondern nur über die Funktionen in src/daten.
 *
 * Der Name darf sich nie ändern, sonst findet die App ihre Daten nicht wieder.
 * Bestehende version()-Einträge bleiben, wie sie sind. Neues kommt in eine neue Version.
 */
export class AppDatenbank extends Dexie {
  /** Unverschlüsselt und nur auf diesem Gerät. Darf nie abgeglichen werden. */
  testliste!: Table<Testeintrag, string>

  /** Tests laufen ohne Abgleich, damit sie nie eine Verbindung nach außen aufbauen. */
  constructor(name = 'my-novels', { abgleich = false } = {}) {
    super(name, abgleich ? { addons: [dexieCloud] } : {})
    this.version(1).stores({ testliste: 'id, erstelltAm' })
    // Dexie Cloud legt eigene Tabellen an und braucht dafür eine neue Version.
    this.version(2).stores({})

    if (abgleich) {
      this.cloud.configure({
        databaseUrl: ABGLEICH_ADRESSE,
        // Sonst hängt Dexie Cloud eine Endung an den Namen und fängt mit einer leeren Datenbank an.
        nameSuffix: false,
        unsyncedTables: NUR_AUF_DIESEM_GERAET,
        // Die App funktioniert auch ohne Anmeldung und fragt erst auf Knopfdruck.
        requireAuth: false,
        customLoginGui: true,
        // Nur der Code aus der E-Mail, keine Anmeldung über Google und Co.
        socialAuth: false,
      })
    }
  }
}

export const db = new AppDatenbank('my-novels', { abgleich: true })
