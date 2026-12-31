import { db, type AppDatenbank } from './db'
import { entferne, legeAb, lies, type Inhalt } from './tresor'

/** Vorläufig, um den Abgleich auszuprobieren. */
export interface Testeintrag {
  text: string
}

const LISTE = 'testliste'

export function ladeTestliste(datenbank: AppDatenbank = db): Promise<Inhalt<Testeintrag>[]> {
  return lies<Testeintrag>(LISTE, datenbank)
}

/** Leere Eingaben werden übergangen. */
export async function ergaenzeTesteintrag(text: string, datenbank: AppDatenbank = db): Promise<void> {
  const inhalt = text.trim()
  if (inhalt) await legeAb(LISTE, { text: inhalt } satisfies Testeintrag, datenbank)
}

export const loescheTesteintrag = (id: string, datenbank: AppDatenbank = db) => entferne(id, datenbank)
