import { useState } from 'react'
import { fehlertext } from '../daten/waechter'

/** Hält fest, ob gerade etwas läuft und was zuletzt schiefging. */
export function useVersuch() {
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string>()
  async function versuche(aktion: () => Promise<unknown>) {
    setLaeuft(true)
    setFehler(undefined)
    try {
      await aktion()
    } catch (e) {
      setFehler(fehlertext(e))
    } finally {
      setLaeuft(false)
    }
  }
  return { laeuft, fehler, versuche }
}
