import { db, type AppDatenbank } from './db'
import { VerstaendlicherFehler } from './fehler'
import { aendere, legeAb, lies, type Inhalt } from './tresor'

export interface Buch {
  titel: string
}

const LISTE = 'buecher'

export const ladeBuecher = (datenbank: AppDatenbank = db): Promise<Inhalt<Buch>[]> => lies<Buch>(LISTE, datenbank)

/** Ergibt die ID des neuen Buches. */
export async function legeBuchAn(titel: string, datenbank: AppDatenbank = db): Promise<string> {
  return legeAb(LISTE, { titel: pruefeTitel(titel) } satisfies Buch, datenbank)
}

export async function benenneBuchUm(id: string, titel: string, datenbank: AppDatenbank = db): Promise<void> {
  const neu = pruefeTitel(titel)
  await aendere<Buch>(id, (buch) => ({ ...buch, titel: neu }), datenbank)
}

function pruefeTitel(titel: string): string {
  const ohneRand = titel.trim()
  if (!ohneRand) throw new VerstaendlicherFehler('Bitte gib dem Buch einen Titel.')
  return ohneRand
}
