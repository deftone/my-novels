import { db, type AppDatenbank } from './db'
import { aendere, entferneMitAllem, legeAb, lies, verschiebe, type Inhalt } from './tresor'

/** Eine Stelle in der Gliederung oder eine Idee. `erledigt` heißt: Diese Stelle ist geschrieben. Ideen nutzen es nicht. */
export interface Eintrag {
  text: string
  erledigt: boolean
}

export type Bereich = 'gliederung' | 'ideen'

const liste = (buchId: string, bereich: Bereich) => `${buchId}/${bereich}`

export const ladeEintraege = (buchId: string, bereich: Bereich, datenbank: AppDatenbank = db): Promise<Inhalt<Eintrag>[]> =>
  lies<Eintrag>(liste(buchId, bereich), datenbank)

/** Legt unten einen leeren Eintrag an und ergibt seine ID. */
export const legeEintragAn = (buchId: string, bereich: Bereich, datenbank: AppDatenbank = db): Promise<string> =>
  legeAb(liste(buchId, bereich), { text: '', erledigt: false } satisfies Eintrag, datenbank)

export const aendereText = (id: string, text: string, datenbank: AppDatenbank = db): Promise<void> =>
  aendere<Eintrag>(id, (e) => ({ ...e, text }), datenbank)

export const setzeErledigt = (id: string, erledigt: boolean, datenbank: AppDatenbank = db): Promise<void> =>
  aendere<Eintrag>(id, (e) => ({ ...e, erledigt }), datenbank)

/** Setzt einen Eintrag hinter einen anderen, ohne `nachId` ganz nach oben. */
export const verschiebeEintrag = (buchId: string, bereich: Bereich, id: string, nachId: string | undefined, datenbank: AppDatenbank = db): Promise<void> =>
  verschiebe(liste(buchId, bereich), id, nachId, datenbank)

export const loescheEintrag = (id: string, datenbank: AppDatenbank = db): Promise<void> => entferneMitAllem(id, id, datenbank)
