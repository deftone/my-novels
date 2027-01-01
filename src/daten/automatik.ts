import { sichereWennFaellig } from './github'
import { dexieCloudServer } from './schluessel'

let laeuft = false

/** Sichert beim Öffnen der App, beim Zurückkehren und sobald wieder Netz da ist, falls eine Sicherung fällig ist. */
export function sichereAutomatisch(): void {
  const versuche = async () => {
    if (laeuft || document.hidden || !navigator.onLine) return
    laeuft = true
    try {
      await sichereWennFaellig(() => dexieCloudServer.holeNeuestes())
    } catch {
      // Der Grund steht am Zugang. Einstellungen und Startseite zeigen ihn an.
    } finally {
      laeuft = false
    }
  }
  void versuche()
  document.addEventListener('visibilitychange', () => void versuche())
  window.addEventListener('online', () => void versuche())
}
