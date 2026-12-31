import { AnmeldeDialog } from './komponenten/AnmeldeDialog'
import { DatenbankHinweis } from './komponenten/DatenbankHinweis'
import { UpdateHinweis } from './komponenten/UpdateHinweis'
import { StartSeite } from './seiten/StartSeite'

export function App() {
  return (
    <>
      <main>
        <DatenbankHinweis />
        <StartSeite />
      </main>
      <AnmeldeDialog />
      <UpdateHinweis />
    </>
  )
}
