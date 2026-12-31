import type { Ausschnitt } from './ausschnitt'
import { db, type AppDatenbank } from './db'
import { VerstaendlicherFehler } from './fehler'
import { nacheinander } from './nacheinander'
import { aendere, entferneBild, entferneMitAllem, ersetzeBild, gibtEs, hatBild, ladeBild, legeAb, lies, setzeAusschnitt, verschiebe, type Bildstand, type Inhalt } from './tresor'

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
export const setzeListenbild = (buchId: string, id: string, bild: Blob, datenbank: AppDatenbank = db): Promise<string> => ersetzeBild(stelle(buchId, id), bild, datenbank)
export const setzeListenbildausschnitt = (buchId: string, id: string, bildId: string, a: Ausschnitt, datenbank: AppDatenbank = db): Promise<void> => setzeAusschnitt(stelle(buchId, id), bildId, a, datenbank)
export const entferneListenbild = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<void> => entferneBild(stelle(buchId, id), datenbank)

// --- Charakterseite ---

const portraitstelle = (buchId: string, id: string) => `${pfad(buchId, id)}/portrait`
export const ladePortrait = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<Bildstand | undefined> => ladeBild(portraitstelle(buchId, id), datenbank)
export const hatPortrait = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<boolean> => hatBild(portraitstelle(buchId, id), datenbank)
export const setzePortrait = (buchId: string, id: string, bild: Blob, datenbank: AppDatenbank = db): Promise<string> => ersetzeBild(portraitstelle(buchId, id), bild, datenbank)
export const setzePortraitausschnitt = (buchId: string, id: string, bildId: string, a: Ausschnitt, datenbank: AppDatenbank = db): Promise<void> => setzeAusschnitt(portraitstelle(buchId, id), bildId, a, datenbank)
export const entfernePortrait = (buchId: string, id: string, datenbank: AppDatenbank = db): Promise<void> => entferneBild(portraitstelle(buchId, id), datenbank)

/** `null` heißt nicht ausgefüllt. */
export type Feldwert = string | number | boolean | null

/** Jedes ausgefüllte Feld ist ein eigener Datensatz, damit sich Änderungen von zwei Geräten nicht gegenseitig zurücknehmen. */
interface Feldsatz {
  feld: string
  wert: Feldwert
  geaendert: number
}

const felderliste = (buchId: string, id: string) => `${pfad(buchId, id)}/felder`

/** Haben zwei Geräte offline dasselbe Feld zum ersten Mal ausgefüllt, gibt es zwei Datensätze. Es gilt der zuletzt geänderte. */
async function ladeSaetze(buchId: string, id: string, datenbank: AppDatenbank) {
  const geltend = new Map<string, { id: string; wert: Feldsatz }>()
  let unlesbar = 0
  for (const satz of await lies<Feldsatz>(felderliste(buchId, id), datenbank)) {
    if (!satz.lesbar) unlesbar++
    else if (satz.wert.geaendert >= (geltend.get(satz.wert.feld)?.wert.geaendert ?? 0)) geltend.set(satz.wert.feld, satz)
  }
  return { geltend, unlesbar }
}

/** Ergibt die Werte nach Feldkennung. */
export async function ladeFelder(buchId: string, id: string, datenbank: AppDatenbank = db): Promise<{ werte: Record<string, Feldwert>; unlesbar: number }> {
  const { geltend, unlesbar } = await ladeSaetze(buchId, id, datenbank)
  return { werte: Object.fromEntries([...geltend].map(([feld, satz]) => [feld, satz.wert.wert])), unlesbar }
}

export function setzeFeld(buchId: string, id: string, feld: string, wert: Feldwert, datenbank: AppDatenbank = db): Promise<void> {
  // Nacheinander, sonst legten zwei schnelle Änderungen am selben Feld zwei Datensätze an.
  return nacheinander(`${id}/${feld}`, async () => {
    const vorhanden = (await ladeSaetze(buchId, id, datenbank)).geltend.get(feld)
    if (vorhanden) {
      await aendere<Feldsatz>(vorhanden.id, (s) => ({ ...s, wert, geaendert: Math.max(Date.now(), s.geaendert + 1) }), datenbank)
      return
    }
    if (wert === null) return
    if (!await gibtEs(id, datenbank)) throw new VerstaendlicherFehler('Diesen Charakter gibt es nicht mehr. Vielleicht wurde er auf einem anderen Gerät gelöscht.')
    await legeAb(felderliste(buchId, id), { feld, wert, geaendert: Date.now() } satisfies Feldsatz, datenbank)
  })
}
