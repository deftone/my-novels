import { useState, type FormEvent } from 'react'
import { benenneBuchUm, legeBuchAn, type Buch } from '../daten/buecher'
import { Dialog } from './Dialog'
import { useVersuch } from './useVersuch'

/** Legt ein Buch an oder ändert ein vorhandenes. */
export function BuchDialog({ buch, onSchliessen }: { buch?: Buch & { id: string }; onSchliessen: () => void }) {
  const { laeuft, fehler, versuche } = useVersuch()
  const [titel, setTitel] = useState(buch?.titel ?? '')

  function speichern(e: FormEvent) {
    e.preventDefault()
    void versuche(async () => {
      if (buch) await benenneBuchUm(buch.id, titel)
      else await legeBuchAn(titel)
      onSchliessen()
    })
  }

  return (
    <Dialog titel={buch ? 'Buch ändern' : 'Neues Buch'} onSchliessen={onSchliessen}>
      <form onSubmit={speichern}>
        <label className="feld">Titel
          <input value={titel} onChange={(e) => setTitel(e.target.value)} autoComplete="off" autoFocus enterKeyHint="done" />
        </label>
        {fehler && <p role="alert" className="fehler">{fehler}</p>}
        <div className="knopfzeile">
          <button type="button" className="zweit" onClick={onSchliessen}>Abbrechen</button>
          <button type="submit" disabled={laeuft || !titel.trim()}>Speichern</button>
        </div>
      </form>
    </Dialog>
  )
}
