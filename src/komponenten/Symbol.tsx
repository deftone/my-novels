const PFADE = {
  einstellungen: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  gliederung: 'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11.5 6.5H20M11.5 12.5H20M11.5 18.5H20',
  charakter: 'M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.5-4 3.5-6 7.5-6s7 2 7.5 6z',
  idee: 'M9 17c0-2-3-3.5-3-7.5a6 6 0 0 1 12 0c0 4-3 5.5-3 7.5zM9.5 20h5M12 17v-4.5M10 10.5l2 2 2-2',
  radierer: 'M9 19.500L3.500 14 14 3.500l6.500 6.500L11 19.500zM8.500 9l6.500 6.500M9 19.500h11.500',
  rueckgaengig: 'M8.5 4.500L4 9l4.500 4.500M4 9h10a5.500 5.500 0 0 1 0 11H9',
  karte: 'M3.5 6.5L9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20zM9 4v13.5M15 6.5V20',
  griff: 'M5 8h14M5 12h14M5 16h14',
  papierkorb: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 11v5.5M13.5 11v5.5',
  auge: 'M2.500 12c2.500-4.500 5.700-6.500 9.500-6.500s7 2 9.500 6.500c-2.500 4.500-5.700 6.500-9.500 6.500s-7-2-9.500-6.500zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  augeZu: 'M2.500 12c2.500-4.500 5.700-6.500 9.500-6.500s7 2 9.500 6.500c-2.500 4.500-5.700 6.500-9.500 6.500s-7-2-9.500-6.500zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4.500 20L19.500 4',
  stift: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',
  schliessen: 'M6 6l12 12M18 6L6 18',
  zurueck: 'M15 5l-7 7 7 7',
}

export type SymbolName = keyof typeof PFADE

export function Symbol({ name }: { name: SymbolName }) {
  return (
    <svg className="symbol" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PFADE[name]} />
    </svg>
  )
}
