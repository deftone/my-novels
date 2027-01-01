import { useMemo } from 'react'
import {
  benenneKarteUm, entferneKartenbild, hatKartenbild, KARTE_MAX_KANTE, ladeKarten, ladeKartenbild, legeKarteAn, loescheKarte, setzeKartenausschnitt, setzeKartenbild, verschiebeKarte,
} from '../daten/karten'
import { entferneStrich, ladeStriche, legeStrichAb, type Strich } from '../daten/striche'
import type { Inhalt } from '../daten/tresor'
import { BildListe, type Sammlung } from './BildListe'

export function KartenListe({ buchId }: { buchId: string }) {
  return <BildListe sammlung={useMemo(() => kartenVon(buchId), [buchId])} />
}

const kartenVon = (buchId: string): Sammlung => ({
  schluessel: `${buchId}/karten`,
  form: 'karte',
  worte: {
    neu: 'Neue Karte', aendern: 'Karte ändern', feld: 'Name', loeschen: 'Karte löschen', frage: 'Karte wirklich löschen?',
    folge: 'wird auf allen Geräten gelöscht, mit ihrem Bild und allem, was darauf gemalt ist.', leer: 'Noch keine Karten. Wie sieht deine Welt aus?',
  },
  ohneNamenErlaubt: true,
  bildNoetig: true,
  maxKante: KARTE_MAX_KANTE,
  lade: async () => (await ladeKarten(buchId)).map((k) => k.lesbar ? { id: k.id, name: k.wert.name } : { id: k.id, grund: k.grund }),
  legeAn: (name) => legeKarteAn(buchId, name),
  benenneUm: (id, name) => benenneKarteUm(id, name),
  verschiebe: (id, nachId) => verschiebeKarte(buchId, id, nachId),
  loesche: (id) => loescheKarte(buchId, id),
  ladeBild: (id) => ladeKartenbild(buchId, id),
  hatBild: (id) => hatKartenbild(buchId, id),
  setzeBild: (id, bild) => setzeKartenbild(buchId, id, bild),
  setzeAusschnitt: (id, bildId, a) => setzeKartenausschnitt(buchId, id, bildId, a),
  entferneBild: (id) => entferneKartenbild(buchId, id),
  zeichnung: (id) => {
    const bekannt = new Map<string, Inhalt<Strich>>()
    return {
      lade: () => ladeStriche(buchId, id, bekannt),
      legeAb: (strich) => legeStrichAb(buchId, id, strich),
      entferne: (strichId) => entferneStrich(buchId, id, strichId),
    }
  },
})
