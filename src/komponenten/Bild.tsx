import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { alsStil, MITTE, type Ausschnitt } from '../daten/ausschnitt'
import type { Bildstand } from '../daten/tresor'
import { Grossansicht, useGrossansicht } from './Grossansicht'
import type { Zeichnung } from './Malbild'
import { useBildadresse } from './useBildadresse'

/** Bücher sind hochkant, Karten quer, Charaktere in der Liste rund, auf ihrer Seite groß. */
export type Form = 'buch' | 'charakter' | 'portrait' | 'karte'

interface Props {
  id: string
  form: Form
  /** Für die Sprachausgabe, wessen Bild es ist. */
  name: string
  lade: (id: string) => Promise<Bildstand | undefined>
  /** Seite, die der Platzhalter öffnet, solange es kein Bild gibt. */
  ziel?: string
  /** Lässt in der Großansicht malen. */
  zeichnung?: (id: string) => Zeichnung
}

/** Unter diesem Namen merkt sich der Verlauf, dass das Bild groß offen ist. */
export const bildkennung = (form: Form, id: string) => `${form}/${id}`

/** Zeigt das gespeicherte Bild eines Buches oder Charakters oder den Platzhalter. Antippen zeigt das Bild groß. */
export function GespeichertesBild({ id, form, name, lade, ziel, zeichnung }: Props) {
  const gemaltes = useMemo(() => zeichnung?.(id), [zeichnung, id])
  const stand = useLiveQuery(async () => (await lade(id)) ?? null, [id])
  const { offen, oeffne, schliesse } = useGrossansicht(bildkennung(form, id))
  // Noch nicht geantwortet: Platz freihalten, damit der Platzhalter nicht kurz aufblitzt.
  if (stand === undefined) return <div className={`bild ${form}`} />
  if (stand && 'bild' in stand) {
    return (
      <>
        <button type="button" className="bildknopf" aria-label={`Bild von ${name} groß ansehen`} onClick={oeffne}>
          <Bild form={form} schluessel={stand.id} bild={stand.bild} ausschnitt={stand.ausschnitt} />
        </button>
        {offen && <Grossansicht bild={stand.bild} schluessel={stand.id} zeichnung={gemaltes} onSchliessen={schliesse} />}
      </>
    )
  }
  const platzhalter = <Bild form={form} bild={undefined} />
  // Der Name daneben führt zum selben Ziel, für Tastatur und Sprachausgabe reicht der.
  return ziel ? <Link to={ziel} className="bildlink" tabIndex={-1} aria-hidden="true" draggable={false}>{platzhalter}</Link> : platzhalter
}

/** Ändert sich der Schlüssel nicht, bleibt das angezeigte Bild stehen. */
export function Bild({ bild, form, schluessel, ausschnitt = MITTE }: { bild: Blob | undefined; form: Form; schluessel?: string; ausschnitt?: Ausschnitt }) {
  const adresse = useBildadresse(bild, schluessel)
  if (adresse) return <span className={`bild foto ${form}`}><img src={adresse} alt="" draggable={false} style={alsStil(ausschnitt)} /></span>
  return form === 'buch' ? <Buch /> : form === 'karte' ? <Karte /> : <Charakter form={form} />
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

function Karte() {
  return (
    <svg className="bild karte" viewBox="0 0 80 60" aria-hidden="true">
      <path className="flaeche" d="M5 11L28 5.500l24 6L75 5v44l-23 6-24-6L5 55z" />
      <path d="M28 5.500c-.6 14 .5 29 0 43.500M52 11.500c.6 14-.5 29 0 43.500" />
      <path d="M12 41c5-9 10-3 14-10M34 24l6 6M40 24l-6 6M58 40l5-9 5 9z" />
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
