import type { Ausschnitt } from './ausschnitt'
import { db, type AppDatenbank } from './db'
import { aendere, entferneBild, entferneMitAllem, ersetzeBild, hatBild, ladeBild, legeAb, lies, setzeAusschnitt, verschiebe, type Bildstand, type Inhalt } from './tresor'

/** Eine Landkarte der Buchwelt. Das Bild ist ein eigener Datensatz. */
export interface Karte {
  /** Darf leer sein, die Liste zeigt dann „Ohne Namen“. */
  name: string
}

/** Schärfer als andere Bilder, damit beim Vergrößern auch kleine Schrift lesbar bleibt. */
export const KARTE_MAX_KANTE = 2400

const liste = (buchId: string) => `${buchId}/karten`
/** Beginnt mit der Buch-ID, damit auch beim Löschen des Buches alles mitgeht. */
const pfad = (buchId: string, id: string) => `${liste(buchId)}/${id}`
const stelle = (buchId: string, id: string) => `${pfad(buchId, id)}/kartenbild`

export const ladeKarten = (buchId: string, datenbank: AppDatenbank = db): Promise<Inhalt<Karte>[]> => lies<Karte>(liste(buchId), datenbank)

/** Ergibt die ID der neuen Karte. */
export const legeKarteAn = (buchId: string, name: string, datenbank: AppDatenbank = db): Promise<string> =>
  legeAb(liste(buchId), { name: name.trim() } satisfies Karte, datenbank)

export const benenneKarteUm = (id: string, name: string, datenbank: AppDatenbank = db): Promise<void> =>
  aendere<Karte>(id, (k) => ({ ...k, name: name.trim() }), datenbank)

/** Setzt eine Karte hinter eine andere, ohne `nachId` ganz nach oben. */
export const verschiebeKarte = (buchId: string, id: string, nachId: string | undefined, datenbank: AppDatenbank = db): Promise<void> =>
  verschiebe(liste(buchId), id, nachId, datenbank)

export const loescheKarte = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<void> =>
  entferneMitAllem(id, pfad(buchId, id), datenbank)

export const ladeKartenbild = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<Bildstand | undefined> => ladeBild(stelle(buchId, id), datenbank)
export const hatKartenbild = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<boolean> => hatBild(stelle(buchId, id), datenbank)
export const setzeKartenbild = (buchId: string, id: string, bild: Blob, datenbank: AppDatenbank = db): Promise<string> => ersetzeBild(stelle(buchId, id), bild, datenbank)
export const setzeKartenausschnitt = (buchId: string, id: string, bildId: string, a: Ausschnitt, datenbank: AppDatenbank = db): Promise<void> => setzeAusschnitt(stelle(buchId, id), bildId, a, datenbank)
export const entferneKartenbild = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<void> => entferneBild(stelle(buchId, id), datenbank)
