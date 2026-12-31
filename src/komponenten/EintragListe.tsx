import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState, type MouseEvent } from 'react'
import { aendereText, ladeEintraege, legeEintragAn, loescheEintrag, setzeErledigt, verschiebeEintrag, type Bereich } from '../daten/eintraege'
import { Dialog } from './Dialog'
import { Schreibfeld } from './Schreibfeld'
import { SortierbareListe } from './SortierbareListe'
import { Symbol } from './Symbol'
import { useVersuch } from './useVersuch'

export function EintragListe({ buchId, bereich }: { buchId: string; bereich: Bereich }) {
  const eintraege = useLiveQuery(() => ladeEintraege(buchId, bereich), [buchId, bereich])
  const { laeuft, fehler, versuche } = useVersuch()
  const [neueId, setNeueId] = useState<string>()
  const [loeschen, setLoeschen] = useState<{ id: string; text: string }>()
  const tastaturhalter = useRef<HTMLInputElement>(null)

  function neu() {
    // iOS öffnet die Tastatur nur direkt beim Antippen. Dieses unsichtbare Feld hält sie offen, bis der neue Eintrag da ist.
    tastaturhalter.current?.focus({ preventScroll: true })
    void versuche(async () => setNeueId(await legeEintragAn(buchId, bereich)))
  }

  function frageNach(e: MouseEvent<HTMLButtonElement>, id: string) {
    // Direkt aus dem Feld lesen: Gerade Getipptes ist vielleicht noch nicht gespeichert und soll nicht als leer gelten.
    const text = e.currentTarget.closest('li')?.querySelector('textarea')?.value.trim() ?? ''
    if (text) setLoeschen({ id, text })
    else void versuche(() => loescheEintrag(id))
  }

  if (!eintraege) return null
  return (
    <>
      {eintraege.length === 0 && <p className="leise">{bereich === 'ideen' ? 'Noch keine Ideen. Was fällt dir ein?' : 'Noch keine Einträge. Was passiert zuerst?'}</p>}
      <SortierbareListe
        klasse="eintraege" eintraege={eintraege}
        name={(e) => (e.lesbar && kurz(e.wert.text, 30)) || 'Leerer Eintrag'}
        klasseVon={(e) => e.lesbar && e.wert.erledigt ? 'erledigt' : ''}
        onVerschiebe={(id, nachId) => verschiebeEintrag(buchId, bereich, id, nachId)}
      >
        {(e, i) => e.lesbar ? (
          <>
            {bereich === 'ideen' ? <span className="haken punkt" aria-hidden="true" /> : <label className="haken">
              <input type="checkbox" aria-label={`Eintrag ${i + 1} ist geschrieben`} checked={e.wert.erledigt}
                onChange={(k) => { const an = k.target.checked; void versuche(() => setzeErledigt(e.id, an)) }} />
            </label>}
            <Schreibfeld name={`Text von Eintrag ${i + 1}`} wert={e.wert.text} autoFocus={e.id === neueId} onSpeichere={(text) => aendereText(e.id, text)} />
            <button type="button" className="symbolknopf" aria-label={`Eintrag ${i + 1} löschen`} disabled={laeuft} onClick={(k) => frageNach(k, e.id)}><Symbol name="papierkorb" /></button>
          </>
        ) : <span className="fehler">{e.grund}</span>}
      </SortierbareListe>
      {fehler && <p role="alert" className="fehler">{fehler}</p>}
      <div className="fuss">
        <input ref={tastaturhalter} className="tastaturhalter" tabIndex={-1} aria-hidden="true" />
        <button type="button" disabled={laeuft} onClick={neu}>Neuer Eintrag</button>
      </div>
      {loeschen && (
        <Dialog titel="Eintrag wirklich löschen?" onSchliessen={() => setLoeschen(undefined)}>
          <p className="umbruch">„{kurz(loeschen.text, 160)}“</p>
          <p>Der Eintrag wird auf allen Geräten gelöscht. Das lässt sich nicht rückgängig machen.</p>
          <div className="knopfzeile">
            <button type="button" className="zweit" autoFocus onClick={() => setLoeschen(undefined)}>Behalten</button>
            <button type="button" className="gefahr" onClick={() => { setLoeschen(undefined); void versuche(() => loescheEintrag(loeschen.id)) }}>Endgültig löschen</button>
          </div>
        </Dialog>
      )}
    </>
  )
}

const kurz = (text: string, laenge: number) => text.length > laenge ? `${text.slice(0, laenge).trimEnd()} …` : text
