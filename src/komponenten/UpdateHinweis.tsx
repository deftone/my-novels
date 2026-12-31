import { useRegisterSW } from 'virtual:pwa-register/react'

/** iOS holt die App oft nur aus dem Hintergrund, ohne neu zu laden. Deshalb dann selbst nach einer neuen Version fragen. */
function beiRueckkehrPruefen(registrierung: ServiceWorkerRegistration | undefined) {
  if (!registrierung) return
  document.addEventListener('visibilitychange', () => {
    // Ohne Netz schlägt die Prüfung fehl, das ist in Ordnung: beim nächsten Mal wieder.
    if (document.visibilityState === 'visible') registrierung.update().catch(() => {})
  })
}

export function UpdateHinweis() {
  const {
    needRefresh: [neueVersion, setNeueVersion],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_adresse, registrierung) => beiRueckkehrPruefen(registrierung) })
  if (!neueVersion) return null

  return (
    <div className="hinweis" role="status">
      <span>Neue Version verfügbar</span>
      <button type="button" className="zweit" onClick={() => setNeueVersion(false)}>Später</button>
      <button type="button" onClick={() => void updateServiceWorker(true)}>Aktualisieren</button>
    </div>
  )
}
