import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { ladeTitelbild } from '../daten/buecher'

/** Zeigt das Bild eines Buches oder den Platzhalter. */
export function BuchBild({ buchId }: { buchId: string }) {
  const stand = useLiveQuery(async () => (await ladeTitelbild(buchId)) ?? null, [buchId])
  // Noch nicht geantwortet: Platz freihalten, damit der Platzhalter nicht kurz aufblitzt.
  if (stand === undefined) return <div className="buchbild" />
  return <Bild schluessel={stand?.id} bild={stand && 'bild' in stand ? stand.bild : undefined} />
}

/** Ändert sich der Schlüssel nicht, bleibt das angezeigte Bild stehen. */
export function Bild({ bild, schluessel }: { bild: Blob | undefined; schluessel?: string }) {
  const adresse = useBildadresse(bild, schluessel)
  return adresse ? <img className="buchbild" src={adresse} alt="" /> : <Platzhalter />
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

function Platzhalter() {
  return (
    <svg className="buchbild" viewBox="0 0 60 80" aria-hidden="true">
      <path className="flaeche" d="M8 6.5C22 5 38 7 53 5.5c1.5 22 0 46 .5 68.500C38 75.500 22 73.500 7.500 74.500 6.500 52 8.500 28 8 6.500z" />
      <path d="M15 6.500c-.8 22 .6 46-.2 67.500" />
      <path d="M34 27l3.200 7 7.600.8-5.700 5.100 1.700 7.500-6.800-3.900-6.600 4 1.500-7.600-5.700-5 7.600-.9z" />
      <path d="M25 58c6-.8 12 .6 18-.2" />
    </svg>
  )
}
