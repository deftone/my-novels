import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Ausschnitt } from '../daten/ausschnitt'
import type { Bildstand } from '../daten/tresor'
import { bildkennung, GespeichertesBild, type Form } from './Bild'
import { BildDialog } from './BildDialog'
import { useGrossansicht } from './Grossansicht'
import type { Zeichnung } from './Malbild'
import { SortierbareListe } from './SortierbareListe'
import { Symbol } from './Symbol'

export const OHNE_NAMEN = 'Ohne Namen'

/** Was die Liste über ihre Einträge wissen muss, ähnlich einem Interface mit je einer Umsetzung für Bücher, Charaktere und Karten. */
export interface Sammlung {
  /** Eindeutig je Liste, damit beim Wechsel neu geladen wird. */
  schluessel: string
  form: Form
  worte: { neu: string; aendern: string; feld: string; loeschen: string; frage: string; folge: string; leer: string }
  ohneNamenErlaubt?: boolean
  /** Ohne Bild lässt sich nichts anlegen, und es lässt sich nur austauschen. */
  bildNoetig?: boolean
  /** Größte Kantenlänge gespeicherter Bilder in Pixeln, sonst die übliche. */
  maxKante?: number
  lade: () => Promise<({ id: string; name: string } | { id: string; grund: string })[]>
  legeAn: (name: string) => Promise<string>
  benenneUm: (id: string, name: string) => Promise<void>
  verschiebe: (id: string, nachId: string | undefined) => Promise<void>
  loesche: (id: string) => Promise<void>
  ladeBild: (id: string) => Promise<Bildstand | undefined>
  hatBild: (id: string) => Promise<boolean>
  /** Ergibt die ID des neuen Bildes. */
  setzeBild: (id: string, bild: Blob) => Promise<string>
  setzeAusschnitt: (id: string, bildId: string, ausschnitt: Ausschnitt) => Promise<void>
  entferneBild: (id: string) => Promise<void>
  /** Nur für Bilder, auf denen sich malen lässt. */
  zeichnung?: (id: string) => Zeichnung
  /** Seite, die beim Antippen aufgeht. Ohne Seite zeigt auch der Name das Bild groß. */
  adresse?: (id: string) => string
}

/** Liste mit Bild und Namen: anlegen, ändern, ordnen, löschen. */
export function BildListe({ sammlung }: { sammlung: Sammlung }) {
  // Liest neu, sobald sich etwas ändert, auch durch den Abgleich. Bis zur ersten Antwort undefined.
  const eintraege = useLiveQuery(() => sammlung.lade(), [sammlung.schluessel])
  const [dialog, setDialog] = useState<'neu' | { vorhanden: { id: string; name: string }; hatBild: boolean }>()

  async function oeffne(vorhanden: { id: string; name: string }) {
    setDialog({ vorhanden, hatBild: await sammlung.hatBild(vorhanden.id) })
  }

  if (!eintraege) return null
  return (
    <>
      {eintraege.length === 0 && <p className="leise">{sammlung.worte.leer}</p>}
      <SortierbareListe klasse="bildliste" eintraege={eintraege} name={(e) => 'name' in e ? e.name || OHNE_NAMEN : 'Unlesbarer Eintrag'} onVerschiebe={sammlung.verschiebe}>
        {(e) => {
          const bild = { id: e.id, form: sammlung.form, lade: sammlung.ladeBild, zeichnung: sammlung.zeichnung }
          if (!('name' in e)) return <><GespeichertesBild {...bild} name={OHNE_NAMEN} /><span className="fehler">{e.grund}</span></>
          const name = e.name || OHNE_NAMEN
          return (
            <>
              <GespeichertesBild {...bild} name={name} ziel={sammlung.adresse?.(e.id)} />
              <Oeffnen ziel={sammlung.adresse?.(e.id)} kennung={bildkennung(sammlung.form, e.id)}><span className={e.name ? 'titel' : 'titel leise'}>{name}</span></Oeffnen>
              <button type="button" className="symbolknopf" aria-label={`${name} ändern`} onClick={() => void oeffne(e)}><Symbol name="stift" /></button>
            </>
          )
        }}
      </SortierbareListe>
      <div className="fuss">
        <button type="button" onClick={() => setDialog('neu')}>{sammlung.worte.neu}</button>
      </div>
      {dialog && <BildDialog sammlung={sammlung} {...(dialog === 'neu' ? {} : dialog)} onSchliessen={() => setDialog(undefined)} />}
    </>
  )
}

/** Der Name führt zur Seite des Eintrags oder zeigt, wenn es keine gibt, das Bild daneben groß. */
function Oeffnen({ ziel, kennung, children }: { ziel?: string; kennung: string; children: ReactNode }) {
  const { oeffne } = useGrossansicht(kennung)
  return ziel
    ? <Link to={ziel} className="oeffnen" draggable={false}>{children}</Link>
    : <button type="button" className="oeffnen" onClick={oeffne}>{children}</button>
}
