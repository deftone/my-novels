import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { alsStil, MITTE, type Ausschnitt } from '../daten/ausschnitt'
import type { Bildstand } from '../daten/tresor'

/** Bücher sind hochkant, Charaktere in der Liste rund, auf ihrer Seite groß. */
export type Form = 'buch' | 'charakter' | 'portrait'

/** Zeigt das gespeicherte Bild eines Buches oder Charakters oder den Platzhalter. */
export function GespeichertesBild({ id, form, lade }: { id: string; form: Form; lade: (id: string) => Promise<Bildstand | undefined> }) {
  const stand = useLiveQuery(async () => (await lade(id)) ?? null, [id])
  // Noch nicht geantwortet: Platz freihalten, damit der Platzhalter nicht kurz aufblitzt.
  if (stand === undefined) return <div className={`bild ${form}`} />
  const da = stand && 'bild' in stand ? stand : undefined
  return <Bild form={form} schluessel={stand?.id} bild={da?.bild} ausschnitt={da?.ausschnitt} />
}

/** Ändert sich der Schlüssel nicht, bleibt das angezeigte Bild stehen. */
export function Bild({ bild, form, schluessel, ausschnitt = MITTE }: { bild: Blob | undefined; form: Form; schluessel?: string; ausschnitt?: Ausschnitt }) {
  const adresse = useBildadresse(bild, schluessel)
  if (adresse) return <span className={`bild foto ${form}`}><img src={adresse} alt="" draggable={false} style={alsStil(ausschnitt)} /></span>
  return form === 'buch' ? <Buch /> : <Charakter form={form} />
}

/** Macht aus Bilddaten eine Adresse für <img> und gibt sie danach wieder frei. */
function useBildadresse(bild: Blob | undefined, schluessel: string | undefined): string | undefined {
  const [adresse, setAdresse] = useState<string>()
  // Die Datenbank liefert bei jedem Lesen ein neues Blob mit demselben Inhalt. Der Schlüssel zeigt, ob es wirklich neu ist.
  const kennung = bild && (schluessel ?? bild)
  useEffect(() => {
    if (!bild) return setAdresse(undefined)
    const neu = URL.createObjectURL(bild)
    setAdresse(neu)
    return () => URL.revokeObjectURL(neu)
  }, [kennung])
  return adresse
}

function Buch() {
  return (
    <svg className="bild buch" viewBox="0 0 60 80" aria-hidden="true">
      <path className="flaeche" d="M8 6.5C22 5 38 7 53 5.5c1.5 22 0 46 .5 68.500C38 75.500 22 73.500 7.500 74.500 6.500 52 8.500 28 8 6.500z" />
      <path d="M15 6.500c-.8 22 .6 46-.2 67.500" />
      <path d="M34 27l3.200 7 7.600.8-5.700 5.100 1.700 7.500-6.800-3.900-6.600 4 1.500-7.600-5.700-5 7.600-.9z" />
      <path d="M25 58c6-.8 12 .6 18-.2" />
    </svg>
  )
}

function Charakter({ form }: { form: Form }) {
  return (
    <svg className={`bild ${form}`} viewBox="0 0 60 60" aria-hidden="true">
      <path className="flaeche" d="M30 2C46 1.5 58.5 13 58 30.5 58.5 46 46 58.5 29.5 58 13 58.5 1.5 46 2 29.5 1.5 14 14 2 30 2z" />
      <path d="M30 14c6 0 9.5 4 9.5 9.5S36 34 30 34s-9.5-5-9.5-10.5S24 14 30 14z" />
      <path d="M13 52c1.5-9 8-13 17-13s15.5 4 17 13" />
    </svg>
  )
}
