import { useState, type ChangeEvent, type FormEvent } from 'react'
import { benenneBuchUm, entferneTitelbild, legeBuchAn, loescheBuch, setzeTitelbild, type Buch } from '../daten/buecher'
import { verkleinereBild } from '../daten/foto'
import { Bild, BuchBild } from './BuchBild'
import { Dialog } from './Dialog'
import { useVersuch } from './useVersuch'

/** Legt ein Buch an oder ändert ein vorhandenes. Gespeichert wird erst mit dem Knopf. */
export function BuchDialog({ buch, hatBild = false, onSchliessen }: { buch?: Buch & { id: string }; hatBild?: boolean; onSchliessen: () => void }) {
  const { laeuft, fehler, versuche } = useVersuch()
  const [titel, setTitel] = useState(buch?.titel ?? '')
  /** undefined: unverändert, null: entfernen */
  const [neuesBild, setNeuesBild] = useState<Blob | null>()
  // Bleibt gemerkt, falls nach dem Anlegen nur das Bild scheitert. Sonst entstünde beim nächsten Versuch ein zweites Buch.
  const [angelegteId, setAngelegteId] = useState(buch?.id)

  const [fragtNach, setFragtNach] = useState(false)

  function waehle(e: ChangeEvent<HTMLInputElement>) {
    const feld = e.currentTarget
    const datei = feld.files?.[0]
    if (!datei) return
    void versuche(async () => {
      setNeuesBild(await verkleinereBild(datei))
      // Damit sich dasselbe Bild noch einmal wählen lässt.
      feld.value = ''
    })
  }

  function speichern(e: FormEvent) {
    e.preventDefault()
    void versuche(async () => {
      let id = angelegteId
      if (!id) {
        id = await legeBuchAn(titel)
        setAngelegteId(id)
      } else if (titel.trim() !== buch?.titel) await benenneBuchUm(id, titel)
      if (neuesBild) await setzeTitelbild(id, neuesBild)
      else if (neuesBild === null) await entferneTitelbild(id)
      onSchliessen()
    })
  }

  if (buch && fragtNach) {
    return (
      <Dialog key="loeschen" titel="Buch wirklich löschen?" onSchliessen={() => setFragtNach(false)}>
        <p><strong className="umbruch">„{buch.titel}“</strong> wird auf allen Geräten gelöscht, mitsamt Zeitstrahl, Charakteren, Ideen und Karten. Das lässt sich nicht rückgängig machen.</p>
        {fehler && <p role="alert" className="fehler">{fehler}</p>}
        <div className="knopfzeile">
          <button type="button" className="zweit" autoFocus disabled={laeuft} onClick={() => setFragtNach(false)}>Behalten</button>
          <button type="button" className="gefahr" disabled={laeuft} onClick={() => void versuche(async () => { await loescheBuch(buch.id); onSchliessen() })}>Endgültig löschen</button>
        </div>
      </Dialog>
    )
  }

  const zeigtBild = neuesBild !== undefined ? neuesBild !== null : hatBild
  return (
    <Dialog key="aendern" titel={buch ? 'Buch ändern' : 'Neues Buch'} onSchliessen={onSchliessen}>
      <form onSubmit={speichern}>
        <div className="bildwahl">
          {neuesBild === undefined && buch ? <BuchBild buchId={buch.id} /> : <Bild bild={neuesBild ?? undefined} />}
          <div className="bildknoepfe">
            <label className="knopf zweit">
              {zeigtBild ? 'Anderes Bild' : 'Bild auswählen'}
              <input type="file" accept="image/*" disabled={laeuft} onChange={waehle} />
            </label>
            {zeigtBild && <button type="button" className="zweit" disabled={laeuft} onClick={() => setNeuesBild(hatBild ? null : undefined)}>Bild entfernen</button>}
          </div>
        </div>
        <label className="feld">Titel
          <input value={titel} onChange={(e) => setTitel(e.target.value)} autoComplete="off" autoFocus={!buch} enterKeyHint="done" />
        </label>
        {fehler && <p role="alert" className="fehler">{fehler}</p>}
        <div className="knopfzeile">
          <button type="button" className="zweit" onClick={onSchliessen}>Abbrechen</button>
          <button type="submit" disabled={laeuft || !titel.trim()}>{laeuft ? 'Einen Moment …' : 'Speichern'}</button>
        </div>
        {buch && <button type="button" className="loeschen" disabled={laeuft} onClick={() => setFragtNach(true)}>Buch löschen</button>}
      </form>
    </Dialog>
  )
}
