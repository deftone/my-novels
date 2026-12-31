import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { aendereText, ladeEintraege, legeEintragAn, setzeErledigt, type Bereich } from '../daten/eintraege'
import { Schreibfeld } from './Schreibfeld'
import { useVersuch } from './useVersuch'

export function EintragListe({ buchId, bereich }: { buchId: string; bereich: Bereich }) {
  const eintraege = useLiveQuery(() => ladeEintraege(buchId, bereich), [buchId, bereich])
  const { laeuft, fehler, versuche } = useVersuch()
  const [neueId, setNeueId] = useState<string>()
  const tastaturhalter = useRef<HTMLInputElement>(null)

  function neu() {
    // iOS öffnet die Tastatur nur direkt beim Antippen. Dieses unsichtbare Feld hält sie offen, bis der neue Eintrag da ist.
    tastaturhalter.current?.focus({ preventScroll: true })
    void versuche(async () => setNeueId(await legeEintragAn(buchId, bereich)))
  }

  if (!eintraege) return null
  return (
    <>
      {eintraege.length === 0 && <p className="leise">Noch keine Einträge. Was passiert zuerst?</p>}
      <ul className="eintraege">
        {eintraege.map((e, i) => (
          <li key={e.id} className={e.lesbar && e.wert.erledigt ? 'erledigt' : undefined}>
            {e.lesbar ? (
              <>
                <label className="haken">
                  <input type="checkbox" aria-label={`Eintrag ${i + 1} ist geschrieben`} checked={e.wert.erledigt}
                    onChange={(k) => { const an = k.target.checked; void versuche(() => setzeErledigt(e.id, an)) }} />
                </label>
                <Schreibfeld name={`Text von Eintrag ${i + 1}`} wert={e.wert.text} autoFocus={e.id === neueId} onSpeichere={(text) => aendereText(e.id, text)} />
              </>
            ) : <span className="fehler">{e.grund}</span>}
          </li>
        ))}
      </ul>
      {fehler && <p role="alert" className="fehler">{fehler}</p>}
      <div className="fuss">
        <input ref={tastaturhalter} className="tastaturhalter" tabIndex={-1} aria-hidden="true" />
        <button type="button" disabled={laeuft} onClick={neu}>Neuer Eintrag</button>
      </div>
    </>
  )
}
