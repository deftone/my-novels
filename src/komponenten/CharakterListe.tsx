import { useMemo } from 'react'
import {
  benenneCharakterUm, entferneListenbild, hatListenbild, ladeCharaktere, ladeListenbild, legeCharakterAn, loescheCharakter, setzeListenbild, setzeListenbildausschnitt, verschiebeCharakter,
} from '../daten/charaktere'
import { BildListe, type Sammlung } from './BildListe'

export function CharakterListe({ buchId }: { buchId: string }) {
  return <BildListe sammlung={useMemo(() => charaktereVon(buchId), [buchId])} />
}

const charaktereVon = (buchId: string): Sammlung => ({
  schluessel: `${buchId}/charaktere`,
  form: 'charakter',
  worte: {
    neu: 'Neuer Charakter', aendern: 'Charakter ändern', feld: 'Name', loeschen: 'Charakter löschen', frage: 'Charakter wirklich löschen?',
    folge: 'wird auf allen Geräten gelöscht, mit Bild und allen Angaben.', leer: 'Noch keine Charaktere. Wer kommt in deinem Buch vor?',
  },
  ohneNamenErlaubt: true,
  lade: async () => (await ladeCharaktere(buchId)).map((c) => c.lesbar ? { id: c.id, name: c.wert.name } : { id: c.id, grund: c.grund }),
  legeAn: (name) => legeCharakterAn(buchId, name),
  benenneUm: (id, name) => benenneCharakterUm(id, name),
  verschiebe: (id, nachId) => verschiebeCharakter(buchId, id, nachId),
  loesche: (id) => loescheCharakter(buchId, id),
  ladeBild: (id) => ladeListenbild(buchId, id),
  hatBild: (id) => hatListenbild(buchId, id),
  setzeBild: (id, bild) => setzeListenbild(buchId, id, bild),
  setzeAusschnitt: (id, bildId, a) => setzeListenbildausschnitt(buchId, id, bildId, a),
  entferneBild: (id) => entferneListenbild(buchId, id),
  adresse: (id) => `/buch/${buchId}/charaktere/${id}`,
})
