/** Platzhalter, solange ein Buch kein eigenes Bild hat. */
export function BuchBild() {
  return (
    <svg className="buchbild" viewBox="0 0 60 80" aria-hidden="true">
      <path className="flaeche" d="M8 6.5C22 5 38 7 53 5.5c1.5 22 0 46 .5 68.500C38 75.500 22 73.500 7.500 74.500 6.500 52 8.500 28 8 6.500z" />
      <path d="M15 6.500c-.8 22 .6 46-.2 67.500" />
      <path d="M34 27l3.200 7 7.600.8-5.700 5.100 1.700 7.500-6.800-3.900-6.600 4 1.500-7.600-5.700-5 7.600-.9z" />
      <path d="M25 58c6-.8 12 .6 18-.2" />
    </svg>
  )
}
