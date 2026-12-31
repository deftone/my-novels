import Dexie, { type Table } from 'dexie'
import dexieCloud from 'dexie-cloud-addon'
import type { Schluesselpaket } from './verschluesselung'

/** Vorläufiger Eintrag zum Ausprobieren. */
export interface Testeintrag {
  id: string
  text: string
  erstelltAm: string
}

/** Der verpackte Datenschlüssel, wird abgeglichen. Einmal angelegt, wird er nie überschrieben. */
export interface Schluesselsatz {
  /** Immer zufällig: Eine feste ID würde Dexie Cloud bei einem zweiten Anlegen stillschweigend überschreiben. */
  id: string
  angelegtAm: string
  pakete: Schluesselpaket[]
}

/** Der geöffnete Schlüssel auf diesem Gerät. Die App kann ihn benutzen, aber nicht auslesen. */
export interface Geraeteschluessel {
  /** Es gibt höchstens einen Datensatz mit dieser festen ID. */
  id: 'daten'
  /** Gehört zu diesem Schluesselsatz. */
  satzId: string
  schluessel: CryptoKey
}

/** Adresse der Datenbank bei Dexie Cloud. Sie ist nicht geheim, der Zugang läuft über die Anmeldung. */
export const ABGLEICH_ADRESSE = 'https://zxzsm7szn.dexie.cloud'

/** Diese Tabellen verlassen das Gerät nie. Alle anderen werden abgeglichen und dürfen nur Verschlüsseltes enthalten. */
export const NUR_AUF_DIESEM_GERAET = ['testliste', 'geraeteschluessel']

/**
 * Die Datenbank im Browser. Seiten greifen nie direkt darauf zu, sondern nur über die Funktionen in src/daten.
 *
 * Der Name darf sich nie ändern, sonst findet die App ihre Daten nicht wieder.
 * Bestehende version()-Einträge bleiben, wie sie sind. Neues kommt in eine neue Version.
 */
export class AppDatenbank extends Dexie {
  /** Unverschlüsselt und nur auf diesem Gerät. Darf nie abgeglichen werden. */
  testliste!: Table<Testeintrag, string>
  schluesselpakete!: Table<Schluesselsatz, string>
  /** Nur auf diesem Gerät. */
  geraeteschluessel!: Table<Geraeteschluessel, string>

  /** Tests laufen ohne Abgleich, damit sie nie eine Verbindung nach außen aufbauen. */
  constructor(name = 'my-novels', { abgleich = false } = {}) {
    super(name, abgleich ? { addons: [dexieCloud] } : {})
    this.version(1).stores({ testliste: 'id, erstelltAm' })
    // Dexie Cloud legt eigene Tabellen an und braucht dafür eine neue Version.
    this.version(2).stores({})
    this.version(3).stores({ schluesselpakete: 'id', geraeteschluessel: 'id' })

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
