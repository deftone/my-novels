import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { legeBuchAn, loescheBuch } from './buecher'
import { AppDatenbank } from './db'
import { benenneKarteUm, hatKartenbild, ladeKarten, ladeKartenbild, legeKarteAn, loescheKarte, setzeKartenausschnitt, setzeKartenbild, verschiebeKarte } from './karten'
import { bereiteVor, speichereNeuenSchluessel, type Vorbereitung } from './schluessel'

let vorbereitet: Vorbereitung
let datenbank: AppDatenbank
beforeAll(async () => { vorbereitet = await bereiteVor('lampe wolke dachs trompete') })
beforeEach(async () => {
  datenbank = new AppDatenbank('test-karten')
  await speichereNeuenSchluessel(vorbereitet, datenbank, { holeNeuestes: async () => {}, hatSchluessel: async () => false })
})
afterEach(async () => { await datenbank.delete() })

const namen = async (buchId: string) => (await ladeKarten(buchId, datenbank)).map((k) => k.lesbar ? k.wert.name : k.grund)
const bild = () => new Blob(['karte'])

it('legt an, benennt um und ordnet, getrennt nach Büchern', async () => {
  const a = await legeKarteAn('b1', ' Nordland ', datenbank)
  const b = await legeKarteAn('b1', '', datenbank)
  await legeKarteAn('b2', 'Insel', datenbank)
  await benenneKarteUm(b, 'Südland', datenbank)
  await verschiebeKarte('b1', a, b, datenbank)
  expect(await namen('b1')).toEqual(['Südland', 'Nordland'])
  expect(await namen('b2')).toEqual(['Insel'])
})

it('löscht eine Karte mit Bild und Ausschnitt und sonst nichts', async () => {
  const [a, b] = [await legeKarteAn('b1', 'A', datenbank), await legeKarteAn('b1', 'B', datenbank)]
  for (const id of [a, b]) await setzeKartenausschnitt('b1', id, await setzeKartenbild('b1', id, bild(), datenbank), { x: 0, y: 1, zoom: 2 }, datenbank)
  expect(await ladeKartenbild('b1', a, datenbank)).toMatchObject({ ausschnitt: { x: 0, y: 1, zoom: 2 } })
  await loescheKarte('b1', a, datenbank)
  expect(await namen('b1')).toEqual(['B'])
  expect([await hatKartenbild('b1', a, datenbank), await hatKartenbild('b1', b, datenbank)]).toEqual([false, true])
  expect([await datenbank.inhalte.count(), await datenbank.bilder.count()]).toEqual([2, 1])
})

it('löscht mit dem Buch auch seine Karten', async () => {
  const buch = await legeBuchAn('Buch', datenbank)
  await setzeKartenbild(buch, await legeKarteAn(buch, 'A', datenbank), bild(), datenbank)
  await loescheBuch(buch, datenbank)
  expect([await datenbank.inhalte.count(), await datenbank.bilder.count()]).toEqual([0, 0])
})
