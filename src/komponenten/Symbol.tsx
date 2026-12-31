const PFADE = {
  einstellungen: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  griff: 'M5 8h14M5 12h14M5 16h14',
  stift: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3',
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
