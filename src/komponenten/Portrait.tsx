import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ChangeEvent } from 'react'
import { MITTE } from '../daten/ausschnitt'
import { entfernePortrait, hatPortrait, ladePortrait, setzePortrait, setzePortraitausschnitt } from '../daten/charaktere'
import { verkleinereBild } from '../daten/foto'
import { Polaroid } from './Abschnitt'
import { Ausschnittwahl } from './Ausschnittwahl'
import { GespeichertesBild } from './Bild'
import { Dialog } from './Dialog'
import { useVersuch } from './useVersuch'

/** Das eigene Foto der Charakterseite. Wird gleich nach dem Auswählen gespeichert. */
export function Portrait({ buchId, id, name }: { buchId: string; id: string; name: string }) {
  const { laeuft, fehler, versuche } = useVersuch()
  const [fragtNach, setFragtNach] = useState(false)
  const [waehltAusschnitt, setWaehltAusschnitt] = useState(false)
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
      <Polaroid><GespeichertesBild id={id} form="portrait" name={name} lade={(i) => ladePortrait(buchId, i)} /></Polaroid>
      <div className="bildknoepfe">
        <label className="knopf zweit">
          {laeuft ? 'Einen Moment …' : vorhanden ? 'Anderes Foto' : 'Foto auswählen'}
          <input type="file" accept="image/*" disabled={laeuft} onChange={waehle} />
        </label>
        {vorhanden && <button type="button" className="zweit" disabled={laeuft} onClick={() => setWaehltAusschnitt(true)}>Ausschnitt</button>}
        {vorhanden && <button type="button" className="zweit" disabled={laeuft} onClick={() => setFragtNach(true)}>Foto entfernen</button>}
      </div>
      {fehler && <p role="alert" className="fehler">{fehler}</p>}
      {waehltAusschnitt && <AusschnittDialog buchId={buchId} id={id} onSchliessen={() => setWaehltAusschnitt(false)} />}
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

function AusschnittDialog({ buchId, id, onSchliessen }: { buchId: string; id: string; onSchliessen: () => void }) {
  const { laeuft, fehler, versuche } = useVersuch()
  const stand = useLiveQuery(async () => (await ladePortrait(buchId, id)) ?? null, [buchId, id])
  const [neu, setNeu] = useState<typeof MITTE>()
  const da = stand && 'bild' in stand ? stand : undefined
  return (
    <Dialog titel="Ausschnitt wählen" onSchliessen={onSchliessen}>
      {da && <Ausschnittwahl form="portrait" bild={da.bild} schluessel={da.id} wert={neu ?? da.ausschnitt ?? MITTE} onAendern={setNeu} />}
      {stand !== undefined && !da && <p>{stand && 'fehlt' in stand ? stand.fehlt : 'Dieses Foto gibt es nicht mehr.'}</p>}
      {fehler && <p role="alert" className="fehler">{fehler}</p>}
      <div className="knopfzeile">
        <button type="button" className="zweit" onClick={onSchliessen}>Abbrechen</button>
        <button type="button" disabled={laeuft || !da} onClick={() => void versuche(async () => { if (da && neu) await setzePortraitausschnitt(buchId, id, da.id, neu); onSchliessen() })}>Speichern</button>
      </div>
    </Dialog>
  )
}
