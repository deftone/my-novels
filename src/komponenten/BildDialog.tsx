import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { MITTE, type Ausschnitt } from '../daten/ausschnitt'
import { verkleinereBild } from '../daten/foto'
import { Ausschnittwahl } from './Ausschnittwahl'
import { Bild } from './Bild'
import { OHNE_NAMEN, type Sammlung } from './BildListe'
import { Dialog } from './Dialog'
import { useVersuch } from './useVersuch'

interface Props {
  sammlung: Sammlung
  vorhanden?: { id: string; name: string }
  hatBild?: boolean
  onSchliessen: () => void
}

/** Legt ein Buch, einen Charakter oder eine Karte an oder ändert Bild und Namen. Gespeichert wird erst mit dem Knopf. */
export function BildDialog({ sammlung, vorhanden, hatBild = false, onSchliessen }: Props) {
  const { worte, form } = sammlung
  const { laeuft, fehler, versuche } = useVersuch()
  const [name, setName] = useState(vorhanden?.name ?? '')
  /** undefined: unverändert, null: entfernen */
  const [neuesBild, setNeuesBild] = useState<Blob | null>()
  /** undefined: unverändert */
  const [ausschnitt, setAusschnitt] = useState<Ausschnitt>()
  const stand = useLiveQuery(async () => (vorhanden && await sammlung.ladeBild(vorhanden.id)) ?? null, [vorhanden?.id])
  const gespeichert = stand && 'bild' in stand ? stand : undefined
  // Bleibt gemerkt, falls nach dem Anlegen nur das Bild scheitert. Sonst entstünde beim nächsten Versuch ein zweiter Eintrag.
  const [angelegteId, setAngelegteId] = useState(vorhanden?.id)

  function setzeNeuesBild(bild: Blob | null | undefined) {
    setNeuesBild(bild)
    setAusschnitt(undefined)
  }

  const [fragtNach, setFragtNach] = useState(false)

  function waehle(e: ChangeEvent<HTMLInputElement>) {
    const feld = e.currentTarget
    const datei = feld.files?.[0]
    if (!datei) return
    void versuche(async () => {
      setzeNeuesBild(await verkleinereBild(datei, sammlung.maxKante))
      // Damit sich dasselbe Bild noch einmal wählen lässt.
      feld.value = ''
    })
  }

  function speichern(e: FormEvent) {
    e.preventDefault()
    void versuche(async () => {
      let id = angelegteId
      if (!id) {
        id = await sammlung.legeAn(name)
        setAngelegteId(id)
      } else if (name.trim() !== vorhanden?.name) await sammlung.benenneUm(id, name)
      if (neuesBild === null) await sammlung.entferneBild(id)
      const bildId = neuesBild ? await sammlung.setzeBild(id, neuesBild) : neuesBild === undefined ? gespeichert?.id : undefined
      if (bildId && ausschnitt) await sammlung.setzeAusschnitt(id, bildId, ausschnitt)
      onSchliessen()
    })
  }

  if (vorhanden && fragtNach) {
    return (
      <Dialog key="loeschen" titel={worte.frage} onSchliessen={() => setFragtNach(false)}>
        <p><strong className="umbruch">{vorhanden.name ? `„${vorhanden.name}“` : OHNE_NAMEN}</strong> {worte.folge} Das lässt sich nicht rückgängig machen.</p>
        {fehler && <p role="alert" className="fehler">{fehler}</p>}
        <div className="knopfzeile">
          <button type="button" className="zweit" autoFocus disabled={laeuft} onClick={() => setFragtNach(false)}>Behalten</button>
          <button type="button" className="gefahr" disabled={laeuft} onClick={() => void versuche(async () => { await sammlung.loesche(vorhanden.id); onSchliessen() })}>Endgültig löschen</button>
        </div>
      </Dialog>
    )
  }

  const bild = neuesBild === undefined ? gespeichert?.bild : neuesBild ?? undefined
  const zeigtBild = neuesBild !== undefined ? neuesBild !== null : hatBild
  const knoepfe = (
    <div className="bildknoepfe">
      <label className="knopf zweit">
        {zeigtBild ? 'Anderes Bild' : 'Bild auswählen'}
        <input type="file" accept="image/*" disabled={laeuft} onChange={waehle} />
      </label>
      {zeigtBild && !sammlung.bildNoetig && <button type="button" className="zweit" disabled={laeuft} onClick={() => setzeNeuesBild(hatBild ? null : undefined)}>Bild entfernen</button>}
    </div>
  )
  return (
    <Dialog key="aendern" titel={vorhanden ? worte.aendern : worte.neu} onSchliessen={onSchliessen}>
      <form onSubmit={speichern}>
        {bild ? (
          <Ausschnittwahl form={form} bild={bild} schluessel={neuesBild ? undefined : gespeichert?.id} wert={ausschnitt ?? (neuesBild ? undefined : gespeichert?.ausschnitt) ?? MITTE} onAendern={setAusschnitt}>
            {knoepfe}
          </Ausschnittwahl>
        ) : <div className="bildwahl"><Bild form={form} bild={undefined} />{knoepfe}</div>}
        <label className="feld">{worte.feld}
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" autoFocus={!vorhanden} enterKeyHint="done" />
        </label>
        {fehler && <p role="alert" className="fehler">{fehler}</p>}
        <div className="knopfzeile">
          <button type="button" className="zweit" onClick={onSchliessen}>Abbrechen</button>
          <button type="submit" disabled={laeuft || (!sammlung.ohneNamenErlaubt && !name.trim()) || (sammlung.bildNoetig && !zeigtBild)}>{laeuft ? 'Einen Moment …' : 'Speichern'}</button>
        </div>
        {vorhanden && <button type="button" className="loeschen" disabled={laeuft} onClick={() => setFragtNach(true)}>{worte.loeschen}</button>}
      </form>
    </Dialog>
  )
}
