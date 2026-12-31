import { useEntwurf } from './useEntwurf'

/** So lange nach dem letzten Tippen wird gespeichert, in Millisekunden. */
const PAUSE = 700

interface Props {
  name: string
  /** Der gespeicherte Text. */
  wert: string
  onSpeichere: (text: string) => Promise<void>
  autoFocus?: boolean
}

/** Mitwachsendes Textfeld, das von selbst speichert. */
export function Schreibfeld({ name, wert, onSpeichere, autoFocus }: Props) {
  const { wert: text, fehler, aendere, beginne, beende } = useEntwurf(wert, onSpeichere, PAUSE)
  return (
    <div className="schreibfeld">
      {/* Der unsichtbare Zwilling mit demselben Text gibt die Höhe vor. Das Leerzeichen zählt eine leere letzte Zeile mit. */}
      <div className="wachsend" data-text={`${text} `}>
        <textarea rows={1} aria-label={name} value={text} autoFocus={autoFocus} onChange={(e) => aendere(e.target.value)} onFocus={beginne} onBlur={beende} />
      </div>
      {fehler && <p role="alert" className="fehler">Noch nicht gespeichert. {fehler}</p>}
    </div>
  )
}
