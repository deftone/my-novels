export type SpeicherStatus = 'dauerhaft' | 'nicht-dauerhaft' | 'nicht-unterstuetzt'

/** Bittet den Browser, die Daten nicht automatisch zu löschen. Safari und Chrome entscheiden ohne Rückfrage. */
export async function fordereDauerhaftenSpeicherAn(): Promise<SpeicherStatus> {
  if (!navigator.storage?.persist) return 'nicht-unterstuetzt'
  const gewaehrt = (await navigator.storage.persisted()) || (await navigator.storage.persist())
  return gewaehrt ? 'dauerhaft' : 'nicht-dauerhaft'
}
