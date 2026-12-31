import { useEffect, useState } from 'react'

/** Macht aus Bilddaten eine Adresse für <img> und gibt sie danach wieder frei. */
export function useBildadresse(bild: Blob | undefined, schluessel: string | undefined): string | undefined {
  const [adresse, setAdresse] = useState<string>()
  // Die Datenbank liefert bei jedem Lesen ein neues Blob mit demselben Inhalt. Der Schlüssel zeigt, ob es wirklich neu ist.
  const kennung = bild && (schluessel ?? bild)
  useEffect(() => {
    if (!bild) return setAdresse(undefined)
    const neu = URL.createObjectURL(bild)
    setAdresse(neu)
    return () => URL.revokeObjectURL(neu)
  }, [kennung])
  return adresse
}
