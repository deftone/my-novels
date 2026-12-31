import type { Feld } from '../daten/charakterfelder'
import type { Feldwert } from '../daten/charaktere'
import { Schreibfeld } from './Schreibfeld'
import { useEntwurf } from './useEntwurf'

interface Props {
  feld: Feld
  werte: Record<string, Feldwert>
  onSpeichere: (kennung: string, wert: Feldwert) => Promise<void>
}

/** Ein Feld der Charakterseite, je nach Art. Passt ein gespeicherter Wert nicht zur Art, gilt das Feld als leer. */
export function Charakterfeld({ feld, werte, onSpeichere }: Props) {
  const wert = werte[feld.kennung] ?? null
  const speichere = (neu: Feldwert) => onSpeichere(feld.kennung, neu)
  const text = (kennung: string, name: string) => {
    const w = werte[kennung]
    return <Schreibfeld name={name} wert={typeof w === 'string' ? w : ''} onSpeichere={(t) => onSpeichere(kennung, t || null)} />
  }
  switch (feld.art) {
    case 'text':
      return (
        <div className={feld.gross ? 'textfeld gross' : 'textfeld'}>
          {!feld.gross && <span className="beschriftung" aria-hidden="true">{feld.name}</span>}
          {text(feld.kennung, feld.name)}
        </div>
      )
    case 'bewertung': return <Bewertung name={feld.name} wert={typeof wert === 'number' ? wert : null} onSpeichere={speichere} />
    case 'auswahl': return <Ankreuzen name={feld.name} form={feld.form} wert={wert === true} onSpeichere={speichere} />
    case 'frei':
      return (
        <div className="frei">
          <Ankreuzen name={feld.name} form="kreis" wert={wert === true} onSpeichere={speichere} />
          <div className="textfeld">{text(`${feld.kennung}.text`, `Text zu: ${feld.name}`)}</div>
        </div>
      )
    case 'regler': return <Regler links={feld.links} rechts={feld.rechts} wert={typeof wert === 'number' ? wert : null} onSpeichere={speichere} />
  }
}

type Speichere = (wert: Feldwert) => Promise<void>

const Fehler = ({ text }: { text: string | undefined }) => text ? <p role="alert" className="fehler">Noch nicht gespeichert. {text}</p> : null

function Ankreuzen({ name, form, wert, onSpeichere }: { name: string; form: 'kreis' | 'kaestchen'; wert: boolean; onSpeichere: Speichere }) {
  const e = useEntwurf<boolean>(wert, (an) => onSpeichere(an || null), 0)
  return (
    <>
      <label className={`ankreuzen ${form}`}><input type="checkbox" checked={e.wert} onChange={(k) => e.aendere(k.target.checked)} />{name}</label>
      <Fehler text={e.fehler} />
    </>
  )
}

/** Vorläufig als Auswahlliste, in Schritt 4.3 werden daraus Kreise. */
function Bewertung({ name, wert, onSpeichere }: { name: string; wert: number | null; onSpeichere: Speichere }) {
  const e = useEntwurf<number | null>(wert, onSpeichere, 0)
  return (
    <>
      <label className="bewertung">{name}
        <select value={e.wert ?? ''} onChange={(k) => e.aendere(k.target.value ? Number(k.target.value) : null)}>
          <option value="">–</option>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} von 5</option>)}
        </select>
      </label>
      <Fehler text={e.fehler} />
    </>
  )
}

/** Vorläufig als einfacher Schieber, in Schritt 4.3 wird daraus das Herz. `null` heißt nicht ausgefüllt, 50 bewusst die Mitte. */
function Regler({ links, rechts, wert, onSpeichere }: { links: string; rechts: string; wert: number | null; onSpeichere: Speichere }) {
  const e = useEntwurf<number | null>(wert, onSpeichere, 400)
  return (
    <div className="regler">
      <span>{links}</span><span>{rechts}</span>
      <input
        type="range" min={0} max={100} value={e.wert ?? 50} className={e.wert === null ? 'leer' : undefined} aria-label={`${links} bis ${rechts}`}
        aria-valuetext={e.wert === null ? 'nicht ausgefüllt' : undefined} onChange={(k) => e.aendere(Number(k.target.value))}
      />
      <button type="button" className="zurueckstellen" disabled={e.wert === null} aria-label={`${links} bis ${rechts} leeren`} onClick={() => e.aendere(null)}>Leeren</button>
      <Fehler text={e.fehler} />
    </div>
  )
}
