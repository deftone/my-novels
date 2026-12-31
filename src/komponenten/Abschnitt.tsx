import type { ReactNode } from 'react'
import { Verzierung, type VerzierungName } from './Verzierung'

/** Neben der Überschrift und auf dem Rand des Kastens, wie auf der Vorlage. */
const SCHMUCK: Record<string, { titel?: VerzierungName; rand?: VerzierungName }> = {
  kopf: { rand: 'funkeln' },
  koerper: { titel: 'strahlen' },
  faehigkeiten: { titel: 'blitz', rand: 'blume' },
  geist: { titel: 'wolke', rand: 'funkeln' },
  sozial: { titel: 'smiley', rand: 'sprechblase' },
  glauben: { titel: 'mond', rand: 'wolke' },
  prioritaeten: { titel: 'stern' },
  notizen: { titel: 'herz' },
}

/** Ein Kasten der Charakterseite, die Überschrift klebt als Streifen auf dem oberen Rand. */
export function Abschnitt({ kennung, name, children }: { kennung: string; name: string; children: ReactNode }) {
  const { titel, rand } = SCHMUCK[kennung] ?? {}
  return (
    <section className={`abschnitt abschnitt-${kennung}`} aria-label={kennung === 'kopf' ? name : undefined}>
      {kennung !== 'kopf' && <div className="aufkleber"><h2>{name}</h2>{titel && <Verzierung name={titel} />}</div>}
      {children}
      {rand && <Verzierung name={rand} klasse="rand" />}
    </section>
  )
}

/** Foto im Rahmen eines Sofortbilds, mit Klebestreifen befestigt. */
export function Polaroid({ children }: { children: ReactNode }) {
  return (
    <div className="polaroid">
      <span className="tesa"><Verzierung name="herz" /></span>
      {children}
      <span className="unterschrift">Portrait</span>
      <Verzierung name="stern" klasse="polaroidstern" />
    </div>
  )
}
