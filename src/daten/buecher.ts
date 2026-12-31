import type { Ausschnitt } from './ausschnitt'
import { db, type AppDatenbank } from './db'
import { VerstaendlicherFehler } from './fehler'
import { aendere, entferneBild, entferneMitAllem, ersetzeBild, hatBild, ladeBild, legeAb, lies, setzeAusschnitt, verschiebe, type Bildstand, type Inhalt } from './tresor'

export interface Buch {
  titel: string
}

const LISTE = 'buecher'

export const ladeBuecher = (datenbank: AppDatenbank = db): Promise<Inhalt<Buch>[]> => lies<Buch>(LISTE, datenbank)

/** Ergibt undefined, wenn es das Buch nicht (mehr) gibt. */
export async function ladeBuch(id: string, datenbank: AppDatenbank = db): Promise<Inhalt<Buch> | undefined> {
  return (await ladeBuecher(datenbank)).find((b) => b.id === id)
}

/** Ergibt die ID des neuen Buches. */
export async function legeBuchAn(titel: string, datenbank: AppDatenbank = db): Promise<string> {
  return legeAb(LISTE, { titel: pruefeTitel(titel) } satisfies Buch, datenbank)
}

export async function benenneBuchUm(id: string, titel: string, datenbank: AppDatenbank = db): Promise<void> {
  const neu = pruefeTitel(titel)
  await aendere<Buch>(id, (buch) => ({ ...buch, titel: neu }), datenbank)
}

/** Setzt ein Buch hinter ein anderes, ohne `nachId` ganz nach oben. */
export const verschiebeBuch = (id: string, nachId: string | undefined, datenbank: AppDatenbank = db): Promise<void> => verschiebe(LISTE, id, nachId, datenbank)

/** Endgültig, mit allem darin. Alles, was zu einem Buch gehört, braucht deshalb ein `gehoertZu`, das mit „Buch-ID/“ beginnt. */
export const loescheBuch = (id: string, datenbank: AppDatenbank = db): Promise<void> => entferneMitAllem(id, id, datenbank)

/** Das Bild ist ein eigener Datensatz: Ändert ein Gerät den Titel und ein anderes das Bild, bleibt beides erhalten. */
const stelle = (buchId: string) => `${buchId}/titelbild`

export const ladeTitelbild = (buchId: string, datenbank: AppDatenbank = db): Promise<Bildstand | undefined> => ladeBild(stelle(buchId), datenbank)
export const hatTitelbild = (buchId: string, datenbank: AppDatenbank = db): Promise<boolean> => hatBild(stelle(buchId), datenbank)
export const setzeTitelbild = (buchId: string, bild: Blob, datenbank: AppDatenbank = db): Promise<string> => ersetzeBild(stelle(buchId), bild, datenbank)
export const setzeTitelbildausschnitt = (buchId: string, bildId: string, a: Ausschnitt, datenbank: AppDatenbank = db): Promise<void> => setzeAusschnitt(stelle(buchId), bildId, a, datenbank)
export const entferneTitelbild = (buchId: string, datenbank: AppDatenbank = db): Promise<void> => entferneBild(stelle(buchId), datenbank)

function pruefeTitel(titel: string): string {
  const ohneRand = titel.trim()
  if (!ohneRand) throw new VerstaendlicherFehler('Bitte gib dem Buch einen Titel.')
  return ohneRand
}
