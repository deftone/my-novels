import { KontoBereich } from '../komponenten/KontoBereich'
import { SchluesselBereich } from '../komponenten/SchluesselBereich'
import { Testliste } from '../komponenten/Testliste'

export function StartSeite() {
  return (
    <>
      <h1>MyNovels</h1>
      <p className="leise">Hier entstehen bald deine Bücher.</p>
      <Testliste />
      <KontoBereich />
      <SchluesselBereich />
    </>
  )
}
