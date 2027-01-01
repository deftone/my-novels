import { useEffect, useRef, type ReactNode } from 'react'

/** Rückfrage über der Seite. */
export function Dialog({ titel, children, onSchliessen }: { titel: string; children: ReactNode; onSchliessen: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])
  return (
    // stopPropagation: React reicht „cancel“ nach oben weiter, in der Großansicht schlösse sich sonst auch die Karte.
    // „cancel“ kommt nur, wenn der Mensch schließt (Escape), nicht wenn die App den Dialog entfernt.
    <dialog ref={ref} aria-label={titel} onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onSchliessen() }}>
      <h2>{titel}</h2>
      {children}
    </dialog>
  )
}
