import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ChangeEvent } from 'react'
import { entfernePortrait, hatPortrait, ladePortrait, setzePortrait } from '../daten/charaktere'
import { verkleinereBild } from '../daten/foto'
import { Polaroid } from './Abschnitt'
import { GespeichertesBild } from './Bild'
import { Dialog } from './Dialog'
import { useVersuch } from './useVersuch'

/** Das eigene Foto der Charakterseite. Wird gleich nach dem Auswählen gespeichert. */
export function Portrait({ buchId, id }: { buchId: string; id: string }) {
  const { laeuft, fehler, versuche } = useVersuch()
  const [fragtNach, setFragtNach] = useState(false)
  const vorhanden = useLiveQuery(() => hatPortrait(buchId, id), [buchId, id])

  function waehle(e: ChangeEvent<HTMLInputElement>) {
    const feld = e.currentTarget
    const datei = feld.files?.[0]
    if (!datei) return
    void versuche(async () => {
      await setzePortrait(buchId, id, await verkleinereBild(datei))
      // Damit sich dasselbe Bild noch einmal wählen lässt.
      feld.value = ''
    })
  }

  return (
    <div className="portraitbereich">
      <Polaroid><GespeichertesBild id={id} form="portrait" lade={(i) => ladePortrait(buchId, i)} /></Polaroid>
      <div className="bildknoepfe">
        <label className="knopf zweit">
          {laeuft ? 'Einen Moment …' : vorhanden ? 'Anderes Foto' : 'Foto auswählen'}
          <input type="file" accept="image/*" disabled={laeuft} onChange={waehle} />
        </label>
        {vorhanden && <button type="button" className="zweit" disabled={laeuft} onClick={() => setFragtNach(true)}>Foto entfernen</button>}
      </div>
      {fehler && <p role="alert" className="fehler">{fehler}</p>}
      {fragtNach && (
        <Dialog titel="Foto entfernen?" onSchliessen={() => setFragtNach(false)}>
          <p>Das Foto verschwindet auf allen Geräten aus der App. In deiner Mediathek ändert sich nichts.</p>
          <div className="knopfzeile">
            <button type="button" className="zweit" autoFocus onClick={() => setFragtNach(false)}>Behalten</button>
            <button type="button" className="gefahr" onClick={() => { setFragtNach(false); void versuche(() => entfernePortrait(buchId, id)) }}>Entfernen</button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
