import { ABSCHNITTE, gruppen, istAusgefuellt, type Feld } from '../daten/charakterfelder'
import type { Feldwert } from '../daten/charaktere'
import { Herz } from './Herzregler'

type Werte = Record<string, Feldwert>

/** Nur lesen: zeigt von der Charakterseite allein das, was ausgefüllt ist. Leere Abschnitte fallen ganz weg. */
export function CharakterAngaben({ werte }: { werte: Werte }) {
  const abschnitte = ABSCHNITTE
    .map((a) => ({ ...a, felder: a.felder.filter((f) => istAusgefuellt(f, werte)) }))
    .filter((a) => a.felder.length > 0)
  return (
    <>
      {abschnitte.map((a) => (
        <section key={a.kennung} className={`abschnitt abschnitt-${a.kennung}`}>
          {a.kennung !== 'kopf' && <h2>{a.name}</h2>}
          {gruppen(a.felder).map((g) => <Gruppe key={g[0]!.kennung} felder={g} werte={werte} />)}
        </section>
      ))}
    </>
  )
}

function Gruppe({ felder, werte }: { felder: Feld[]; werte: Werte }) {
  const art = felder[0]!.art
  if (art === 'auswahl' || art === 'frei') {
    return <ul className="gruppe merkmale">{felder.map((f) => <li key={f.kennung}>{merkmal(f, werte)}</li>)}</ul>
  }
  return <div className="gruppe">{felder.map((f) => <Angabe key={f.kennung} feld={f} werte={werte} />)}</div>
}

/** Bei eigenen Zeilen zählt der eigene Text, die Beschriftung nur, wenn er fehlt. */
function merkmal(feld: Feld, werte: Werte): string {
  const text = werte[`${feld.kennung}.text`]
  if (feld.art === 'frei' && typeof text === 'string' && text.trim()) return text.trim()
  return 'name' in feld ? feld.name : ''
}

function Angabe({ feld, werte }: { feld: Feld; werte: Werte }) {
  const wert = werte[feld.kennung]
  switch (feld.art) {
    case 'text':
      return (
        <div className="angabe">
          {!feld.gross && <span className="beschriftung">{feld.name}</span>}
          <p className="freitext">{String(wert).trim()}</p>
        </div>
      )
    case 'bewertung':
      return (
        <div className="bewertung">
          <span>{feld.name}</span>
          <div className="kreise fest" role="img" aria-label={`${wert} von 5`}>
            {[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= Number(wert) ? 'voll' : undefined} />)}
          </div>
        </div>
      )
    case 'regler':
      return (
        <div className="regler fest">
          <span>{feld.links}</span><span>{feld.rechts}</span>
          <div className="bahn" role="img" aria-label={`${wert} von 100 zwischen ${feld.links} und ${feld.rechts}`}>
            <div className="herz" style={{ left: `${Number(wert)}%` }}><Herz /></div>
          </div>
        </div>
      )
    default: return null
  }
}
