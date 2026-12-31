/** So nah an der Mitte rastet das Herz ein, damit sich „genau dazwischen“ leicht treffen lässt. */
const EINRASTEN = 3
/** So viele Pixel muss der Finger waagerecht wandern, bevor sich das Herz bewegt. */
const SCHWELLE = 6

/** Wert von 0 bis 100, wenn das Herz von `start` aus um `dx` Pixel verschoben wird. */
export function verschobenerWert(start: number, dx: number, breite: number): number {
  const roh = start + (dx / Math.max(1, breite)) * 100
  const wert = Math.round(Math.min(100, Math.max(0, roh)))
  return Math.abs(wert - 50) <= EINRASTEN ? 50 : wert
}

/** Erst eine deutlich waagerechte Bewegung verschiebt das Herz, eine senkrechte ist Scrollen. */
export const willVerschieben = (dx: number, dy: number): boolean => Math.abs(dx) >= SCHWELLE && Math.abs(dx) > Math.abs(dy)
