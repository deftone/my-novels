import { db, type AppDatenbank } from './db'
import { aendere, entferneBild, entferneMitAllem, ersetzeBild, hatBild, ladeBild, legeAb, lies, verschiebe, type Bildstand, type Inhalt } from './tresor'

export interface Charakter {
  /** Darf leer sein, die Liste zeigt dann „Ohne Namen“. */
  name: string
}

const liste = (buchId: string) => `${buchId}/charaktere`
/** Beginnt mit der Buch-ID, damit auch beim Löschen des Buches alles mitgeht. */
const pfad = (buchId: string, id: string) => `${liste(buchId)}/${id}`
/** Das runde Bild. Die Charakterseite bekommt ein eigenes. */
const stelle = (buchId: string, id: string) => `${pfad(buchId, id)}/listenbild`

export const ladeCharaktere = (buchId: string, datenbank: AppDatenbank = db): Promise<Inhalt<Charakter>[]> => lies<Charakter>(liste(buchId), datenbank)

/** Ergibt die ID des neuen Charakters. */
export const legeCharakterAn = (buchId: string, name: string, datenbank: AppDatenbank = db): Promise<string> =>
  legeAb(liste(buchId), { name: name.trim() } satisfies Charakter, datenbank)

export const benenneCharakterUm = (id: string, name: string, datenbank: AppDatenbank = db): Promise<void> =>
  aendere<Charakter>(id, (c) => ({ ...c, name: name.trim() }), datenbank)

/** Setzt einen Charakter hinter einen anderen, ohne `nachId` ganz nach oben. */
export const verschiebeCharakter = (buchId: string, id: string, nachId: string | undefined, datenbank: AppDatenbank = db): Promise<void> =>
  verschiebe(liste(buchId), id, nachId, datenbank)

export const loescheCharakter = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<void> =>
  entferneMitAllem(id, pfad(buchId, id), datenbank)

export const ladeListenbild = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<Bildstand | undefined> => ladeBild(stelle(buchId, id), datenbank)
export const hatListenbild = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<boolean> => hatBild(stelle(buchId, id), datenbank)
export const setzeListenbild = (buchId: string, id: string, bild: Blob, datenbank: AppDatenbank = db): Promise<void> => ersetzeBild(stelle(buchId, id), bild, datenbank)
export const entferneListenbild = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<void> => entferneBild(stelle(buchId, id), datenbank)
