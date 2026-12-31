/** Lage eines Eintrags beim Beginn des Ziehens, in Pixeln. */
export interface Lage {
  oben: number
  hoehe: number
}

/** An welche Stelle der gezogene Eintrag gehört, wenn er um `dy` verschoben ist. */
export function zielstelle(lagen: Lage[], von: number, dy: number): number {
  const gezogen = lagen[von]!
  const oben = gezogen.oben + dy
  const unten = oben + gezogen.hoehe
  // Ein Nachbar macht Platz, sobald die Kante des gezogenen Eintrags über seine Mitte kommt.
  return lagen.filter(({ oben: o, hoehe }, i) => i !== von && (i < von ? oben >= o + hoehe / 2 : unten > o + hoehe / 2)).length
}

/** Um wie viele Pixel ein anderer Eintrag zur Seite rückt. */
export function ausweichen(lagen: Lage[], von: number, nach: number, i: number): number {
  // Platz des gezogenen Eintrags samt Abstand zum Nachbarn.
  const abstand = lagen.length > 1 ? lagen[1]!.oben - lagen[0]!.oben - lagen[0]!.hoehe : 0
  const platz = lagen[von]!.hoehe + abstand
  if (i > von && i <= nach) return -platz
  if (i < von && i >= nach) return platz
  return 0
}

export function verschoben<T>(liste: T[], von: number, nach: number): T[] {
  const neu = liste.filter((_, i) => i !== von)
  neu.splice(nach, 0, liste[von]!)
  return neu
}
