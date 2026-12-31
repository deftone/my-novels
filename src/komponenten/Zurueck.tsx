import { Link } from 'react-router'
import { Symbol } from './Symbol'

/** Pfeil oben links. */
export function Zurueck({ nach, name }: { nach: string; name: string }) {
  return <Link to={nach} className="symbolknopf" aria-label={name}><Symbol name="zurueck" /></Link>
}
