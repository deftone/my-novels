import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { klemmt, ladeZugang } from '../daten/sicherungszugang'

/** Erscheint nur, wenn die automatische Sicherung seit Tagen nicht gelingt, zum Beispiel weil der Token abgelaufen ist. */
export function SicherungHinweis() {
  const zugang = useLiveQuery(() => ladeZugang())
  if (!klemmt(zugang, new Date())) return null
  return (
    <section className="kasten" role="status">
      <p>Die Sicherung auf GitHub klappt gerade nicht. Deine Bücher sind davon nicht betroffen.</p>
      <Link to="/einstellungen" className="knopf">Nachsehen</Link>
    </section>
  )
}
