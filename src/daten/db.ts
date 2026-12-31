import Dexie, { type Table } from 'dexie'
import dexieCloud from 'dexie-cloud-addon'
import type { Schluesselpaket } from './verschluesselung'

/**
 * Ein verschlüsselter Datensatz, wie er auf dem Gerät und bei Dexie Cloud liegt.
 * Offen sichtbar sind nur ID, Zugehörigkeit, Reihenfolge und Zeitpunkt. Lesen und Schreiben läuft über tresor.ts.
 */
export interface VerschlossenerInhalt {
  id: string
  /** Zu welcher Liste der Inhalt gehört. Enthält nie etwas Eingegebenes. */
  gehoertZu: string
  angelegtAm: string
  /** Kleinere stehen weiter oben. Zwischen zwei Zahlen passt fast immer noch eine, verschoben wird so nur ein Datensatz. */
  reihenfolge: number
  /** Mit welchem Schluesselsatz er sich öffnen lässt. */
  satzId: string
  /** Der Geheimtext als Base64, in Stücken. Warum in Stücken, steht in tresor.ts. */
  geheim: string[]
}

/** Ein verschlüsseltes Bild. Bilder werden nie geändert, nur durch neue ersetzt. */
export interface VerschlossenesBild {
  id: string
  /** Buch-ID und Verwendung, zum Beispiel „…/titelbild“. */
  gehoertZu: string
  angelegtAm: string
  satzId: string
  /** Als Bytes, die Dexie Cloud in den größeren Bilderspeicher auslagert. */
  geheim: Uint8Array<ArrayBuffer>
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
export const NUR_AUF_DIESEM_GERAET = ['geraeteschluessel']

/**
 * Die Datenbank im Browser. Seiten greifen nie direkt darauf zu, sondern nur über die Funktionen in src/daten.
 *
 * Der Name darf sich nie ändern, sonst findet die App ihre Daten nicht wieder.
 * Bestehende version()-Einträge bleiben, wie sie sind. Neues kommt in eine neue Version.
 */
export class AppDatenbank extends Dexie {
  /**
   * Alle Texte der App, verschlüsselt, für sämtliche Listen in einer Tabelle. Ein Gerät mit einer älteren App-Version
   * ignoriert Tabellen, die es nicht kennt, und holt deren Daten nicht nach. Mit nur einer Tabelle kann das nicht passieren.
   */
  inhalte!: Table<VerschlossenerInhalt, string>
  /** Getrennt von den Texten, damit Listen schnell laden. */
  bilder!: Table<VerschlossenesBild, string>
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
    this.version(4).stores({ inhalte: 'id, gehoertZu', bilder: 'id, gehoertZu' })
    // Die unverschlüsselte Testliste aus Etappe 1 wird nicht mehr gebraucht.
    this.version(5).stores({ testliste: null })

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
