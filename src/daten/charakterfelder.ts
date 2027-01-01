import type { Feldwert } from './charaktere'

/**
 * Alle Felder der Charakterseite, in der Reihenfolge der Anzeige. Ein neues Feld braucht nur eine neue Zeile hier.
 * Kennungen stehen in den gespeicherten Daten und dürfen sich nie ändern, Beschriftungen schon.
 */
export type Feld =
  | { art: 'text'; kennung: string; name: string; gross?: boolean }
  /** 1 bis 5 */
  | { art: 'bewertung'; kennung: string; name: string }
  | { art: 'auswahl'; kennung: string; name: string; form: 'kreis' | 'kaestchen' }
  /** Ankreuzen und eigener Text. Der Text liegt unter „kennung.text“. */
  | { art: 'frei'; kennung: string; name: string }
  /** 0 (ganz links) bis 100 (ganz rechts) */
  | { art: 'regler'; kennung: string; links: string; rechts: string }

export interface Abschnitt {
  kennung: string
  name: string
  felder: Feld[]
}

type Paare = Record<string, string>
const texte = (p: Paare): Feld[] => Object.entries(p).map(([kennung, name]) => ({ art: 'text', kennung, name }))
const bewertungen = (p: Paare): Feld[] => Object.entries(p).map(([kennung, name]) => ({ art: 'bewertung', kennung, name }))
const auswahl = (form: 'kreis' | 'kaestchen', p: Paare): Feld[] => Object.entries(p).map(([kennung, name]) => ({ art: 'auswahl', kennung, name, form }))
const regler = (p: Record<string, [string, string]>): Feld[] =>
  Object.entries(p).map(([kennung, [links, rechts]]) => ({ art: 'regler', kennung, links, rechts }))

/** Der Name fehlt hier, weil er zur Charakterliste gehört. */
export const ABSCHNITTE: Abschnitt[] = [
  {
    kennung: 'kopf', name: 'Über mich',
    felder: texte({
      'kopf.spitzname': 'Spitzname(n)', 'kopf.rasse': 'Rasse / Spezies', 'kopf.alter': 'Alter', 'kopf.geschlecht': 'Geschlecht',
      'kopf.gesinnung': 'Gesinnung', 'kopf.beruf': 'Klasse / Beruf',
    }),
  },
  {
    kennung: 'koerper', name: 'Körper',
    felder: bewertungen({
      'koerper.staerke': 'Stärke', 'koerper.geschicklichkeit': 'Geschicklichkeit', 'koerper.gesundheit': 'Gesundheit', 'koerper.energie': 'Energie',
      'koerper.stil': 'Stil', 'koerper.schoenheit': 'Schönheit', 'koerper.hygiene': 'Hygiene',
    }),
  },
  {
    kennung: 'faehigkeiten', name: 'Fähigkeiten',
    felder: [
      ...auswahl('kreis', {
        'faehigkeiten.wahrnehmung': 'Wahrnehmung', 'faehigkeiten.kommunikation': 'Kommunikation', 'faehigkeiten.ueberzeugung': 'Überzeugung',
        'faehigkeiten.vermittlung': 'Vermittlung', 'faehigkeiten.bildung': 'Bildung', 'faehigkeiten.kreativitaet': 'Kreativität',
        'faehigkeiten.kochen': 'Kochen', 'faehigkeiten.technik': 'Technikverständnis', 'faehigkeiten.kampf': 'Kampf',
        'faehigkeiten.ueberleben': 'Überleben', 'faehigkeiten.heimlichkeit': 'Heimlichkeit', 'faehigkeiten.strassenklugheit': 'Straßenklugheit',
        'faehigkeiten.verfuehrung': 'Verführung', 'faehigkeiten.glueck': 'Glück', 'faehigkeiten.tiere': 'Tiere',
        'faehigkeiten.kinder': 'Kinder beruhigen',
      }),
      { art: 'frei', kennung: 'faehigkeiten.frei1', name: 'Eigene Fähigkeit' },
      { art: 'frei', kennung: 'faehigkeiten.frei2', name: 'Noch eine eigene Fähigkeit' },
    ],
  },
  {
    kennung: 'geist', name: 'Geist',
    felder: [
      ...auswahl('kreis', {
        'geist.intelligenz': 'Intelligenz', 'geist.glueck': 'Glück', 'geist.spiritualitaet': 'Spiritualität', 'geist.selbstbewusstsein': 'Selbstbewusstsein',
        'geist.humor': 'Humor', 'geist.angst': 'Angst', 'geist.geduld': 'Geduld', 'geist.leidenschaft': 'Leidenschaft',
      }),
      ...regler({
        'geist.nett-gemein': ['Nett', 'Gemein'], 'geist.mutig-feige': ['Mutig', 'Feige'], 'geist.pazifist-gewalttaetig': ['Pazifist', 'Gewalttätig'],
        'geist.nachdenklich-impulsiv': ['Nachdenklich', 'Impulsiv'], 'geist.umgaenglich-widerspenstig': ['Umgänglich', 'Widerspenstig'],
        'geist.idealistisch-pragmatisch': ['Idealistisch', 'Pragmatisch'], 'geist.sparsam-grosszuegig': ['Sparsam', 'Großzügig'],
        'geist.extrovertiert-introvertiert': ['Extrovertiert', 'Introvertiert'], 'geist.gefasst-wild': ['Gefasst', 'Wild'],
      }),
      ...auswahl('kaestchen', {
        'geist.ehrgeizig': 'Ehrgeizig', 'geist.besitzergreifend': 'Besitzergreifend', 'geist.stur': 'Stur', 'geist.eifersuechtig': 'Eifersüchtig',
        'geist.entschlossen': 'Entschlossen', 'geist.perfektionist': 'Perfektionist',
      }),
    ],
  },
  {
    kennung: 'sozial', name: 'Sozial',
    felder: [
      ...bewertungen({ 'sozial.charisma': 'Charisma', 'sozial.empathie': 'Empathie', 'sozial.grosszuegigkeit': 'Großzügigkeit', 'sozial.aggression': 'Aggression' }),
      ...regler({
        'sozial.ehrlich-hinterlistig': ['Ehrlich', 'Hinterlistig'], 'sozial.anfuehrer-mitlaeufer': ['Anführer', 'Mitläufer'],
        'sozial.hoeflich-unhoeflich': ['Höflich', 'Unhöflich'], 'sozial.politisch-gleichgueltig': ['Politisch', 'Gleichgültig'],
      }),
      ...auswahl('kaestchen', {
        'sozial.cool': 'Cool', 'sozial.suess': 'Süß', 'sozial.lustig': 'Lustig', 'sozial.leichtglaeubig': 'Leichtgläubig', 'sozial.flirty': 'Flirty',
        'sozial.gehorsam': 'Gehorsam', 'sozial.verzeihend': 'Verzeihend', 'sozial.gruselig': 'Gruselig',
      }),
    ],
  },
  {
    kennung: 'glauben', name: 'Glauben',
    felder: auswahl('kreis', {
      'glauben.hoehere-macht': 'Höhere Macht', 'glauben.schicksal': 'Schicksal', 'glauben.magie': 'Magie', 'glauben.seelenverwandte': 'Seelenverwandte',
      'glauben.gut-boese': 'Gut & Böse', 'glauben.glueck': 'Glück',
    }),
  },
  {
    kennung: 'prioritaeten', name: 'Prioritäten',
    felder: [
      ...auswahl('kreis', {
        'prioritaeten.familie': 'Familie', 'prioritaeten.freunde': 'Freunde', 'prioritaeten.liebe': 'Liebe', 'prioritaeten.zuhause': 'Zuhause',
        'prioritaeten.gesundheit': 'Gesundheit', 'prioritaeten.lob': 'Lob', 'prioritaeten.gerechtigkeit': 'Gerechtigkeit', 'prioritaeten.wahrheit': 'Wahrheit',
        'prioritaeten.macht': 'Macht', 'prioritaeten.ruhm': 'Ruhm', 'prioritaeten.reichtum': 'Reichtum',
      }),
      { art: 'frei', kennung: 'prioritaeten.anderes', name: 'Anderes' },
    ],
  },
  // Hieß zuerst „Notizen“, dann „Vergangenheit“, die Kennung bleibt deshalb so.
  { kennung: 'notizen', name: 'Vergangenheit/Notizen', felder: [{ art: 'text', kennung: 'notizen.text', name: 'Vergangenheit/Notizen', gross: true }] },
]

/** Fasst aufeinanderfolgende Felder derselben Art zusammen, damit sie als Block angeordnet werden können. */
export function gruppen(felder: Feld[]): Feld[][] {
  const ergebnis: Feld[][] = []
  for (const feld of felder) {
    const letzte = ergebnis.at(-1)
    if (letzte?.[0]?.art === feld.art) letzte.push(feld)
    else ergebnis.push([feld])
  }
  return ergebnis
}

/** Eine eigene Zeile zählt schon, wenn nur Text darin steht. Ein Regler zählt auch bei 0 und in der Mitte. */
export function istAusgefuellt(feld: Feld, werte: Record<string, Feldwert>): boolean {
  const hatText = (w: Feldwert | undefined) => typeof w === 'string' && w.trim() !== ''
  const wert = werte[feld.kennung]
  switch (feld.art) {
    case 'text': return hatText(wert)
    case 'bewertung':
    case 'regler': return typeof wert === 'number'
    case 'auswahl': return wert === true
    case 'frei': return wert === true || hatText(werte[`${feld.kennung}.text`])
  }
}
