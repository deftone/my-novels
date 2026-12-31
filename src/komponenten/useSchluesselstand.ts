import { useLiveQuery, useObservable } from 'dexie-react-hooks'
import { benutzer, grundabgleich } from '../daten/konto'
import { bestimmeStand, ladeGeraeteschluessel, ladeSchluesselsatz, type Schluesselstand } from '../daten/schluessel'

/** Ergibt undefined, solange die Datenbank noch nicht geantwortet hat. */
export function useSchluesselstand(): Schluesselstand | undefined {
  const wer = useObservable(benutzer)
  const abgleich = useObservable(grundabgleich)
  const lokal = useLiveQuery(async () => ({ satz: await ladeSchluesselsatz(), geraet: await ladeGeraeteschluessel() }))
  if (!lokal) return undefined
  return bestimmeStand({
    ...lokal,
    angemeldet: !!wer?.isLoggedIn,
    // Erst wenn der Bereich dieses Kontos dabei ist, kam alles vom Server an. Der Abgleich ohne Anmeldung zählt nicht.
    abgeglichen: !!wer?.userId && !!abgleich?.realms.includes(wer.userId),
  })
}
