import { Navigate, Route, Routes } from 'react-router'
import { AnmeldeDialog } from './komponenten/AnmeldeDialog'
import { DatenbankHinweis } from './komponenten/DatenbankHinweis'
import { UpdateHinweis } from './komponenten/UpdateHinweis'
import { BuchSeite } from './seiten/BuchSeite'
import { CharakterBearbeitenSeite, CharakterSeite } from './seiten/CharakterSeite'
import { EinstellungenSeite } from './seiten/EinstellungenSeite'
import { StartSeite } from './seiten/StartSeite'

export function App() {
  return (
    <>
      <main>
        <DatenbankHinweis />
        <Routes>
          <Route path="/" element={<StartSeite />} />
          <Route path="/einstellungen" element={<EinstellungenSeite />} />
          <Route path="/buch/:buchId/:tab?" element={<BuchSeite />} />
          <Route path="/buch/:buchId/charaktere/:charakterId" element={<CharakterSeite />} />
          <Route path="/buch/:buchId/charaktere/:charakterId/bearbeiten" element={<CharakterBearbeitenSeite />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <AnmeldeDialog />
      <UpdateHinweis />
    </>
  )
}
