import { useObservable } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { bereinigeEingabe, meldungstext, rueckfragen, type Rueckfrage } from '../daten/konto'
import { Dialog } from './Dialog'

/** Zeigt die Rückfragen von Dexie Cloud auf Deutsch: Mailadresse, Code und Warnungen. */
export function AnmeldeDialog() {
  const frage = useObservable(rueckfragen)
  if (!frage) return null
  // Der Schlüssel sorgt für ein leeres Feld, wenn nach der Adresse der Code dran ist.
  return <Frage key={frage.type} frage={frage} />
}

const TITEL: Partial<Record<Rueckfrage['type'], string>> = {
  email: 'Anmelden',
  otp: 'Code eingeben',
  'logout-confirmation': 'Trotzdem abmelden?',
}

function Frage({ frage }: { frage: Rueckfrage }) {
  const [wert, setWert] = useState('')
  const feld = frage.type === 'email' || frage.type === 'otp' ? frage.type : undefined

  function absenden(e: FormEvent) {
    e.preventDefault()
    frage.onSubmit(feld ? { [feld]: bereinigeEingabe(feld, wert) } : {})
  }

  return (
    <Dialog titel={TITEL[frage.type] ?? 'Hinweis'} onSchliessen={() => frage.onCancel()}>
      <form onSubmit={absenden} noValidate>
        {frage.alerts.map((m, i) => <p key={i} role={m.type === 'error' ? 'alert' : undefined} className={m.type === 'error' ? 'fehler' : undefined}>{meldungstext(m)}</p>)}
        {feld === 'email' && (
          <label className="feld">Mailadresse
            <input type="email" value={wert} onChange={(e) => setWert(e.target.value)} autoComplete="email" autoCapitalize="none" autoFocus enterKeyHint="next" />
          </label>
        )}
        {feld === 'otp' && (
          <label className="feld">Code aus der E-Mail
            <input value={wert} onChange={(e) => setWert(e.target.value)} autoComplete="one-time-code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoFocus enterKeyHint="done" />
          </label>
        )}
        <div className="knopfzeile">
          {frage.type !== 'message-alert' && <button type="button" className="zweit" onClick={() => frage.onCancel()}>Abbrechen</button>}
          <button type="submit" disabled={!!feld && !wert.trim()}>
            {frage.type === 'email' ? 'Code anfordern' : frage.type === 'otp' ? 'Anmelden' : frage.type === 'logout-confirmation' ? 'Abmelden' : 'Verstanden'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
