import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { legeBuchAn, loescheBuch } from './buecher'
import { benenneCharakterUm, hatListenbild, ladeCharaktere, legeCharakterAn, loescheCharakter, setzeListenbild, verschiebeCharakter } from './charaktere'
import { AppDatenbank } from './db'
import { bereiteVor, speichereNeuenSchluessel, type Vorbereitung } from './schluessel'

let vorbereitet: Vorbereitung
let datenbank: AppDatenbank
beforeAll(async () => { vorbereitet = await bereiteVor('lampe wolke dachs trompete') })
beforeEach(async () => {
  datenbank = new AppDatenbank('test-charaktere')
  await speichereNeuenSchluessel(vorbereitet, datenbank, { holeNeuestes: async () => {}, hatSchluessel: async () => false })
})
afterEach(async () => { await datenbank.delete() })

const namen = async (buchId: string) => (await ladeCharaktere(buchId, datenbank)).map((c) => c.lesbar ? c.wert.name : c.grund)
const bild = () => new Blob(['bild'])

it('legt an, benennt um und ordnet, getrennt nach Büchern', async () => {
  const a = await legeCharakterAn('b1', ' Claude ', datenbank)
  const b = await legeCharakterAn('b1', '', datenbank)
  await legeCharakterAn('b2', 'Drache', datenbank)
  expect(await namen('b1')).toEqual(['Claude', ''])
  await benenneCharakterUm(b, 'Mina', datenbank)
  await verschiebeCharakter('b1', a, b, datenbank)
  expect(await namen('b1')).toEqual(['Mina', 'Claude'])
  expect(await namen('b2')).toEqual(['Drache'])
})

it('löscht einen Charakter mit seinem Bild und sonst nichts', async () => {
  const [a, b] = [await legeCharakterAn('b1', 'A', datenbank), await legeCharakterAn('b1', 'B', datenbank)]
  for (const id of [a, b]) await setzeListenbild('b1', id, bild(), datenbank)
  await loescheCharakter('b1', a, datenbank)
  expect(await namen('b1')).toEqual(['B'])
  expect(await hatListenbild('b1', a, datenbank)).toBe(false)
  expect(await hatListenbild('b1', b, datenbank)).toBe(true)
})

it('löscht mit dem Buch auch Charaktere und ihre Bilder', async () => {
  const buchId = await legeBuchAn('Drache', datenbank)
  await setzeListenbild(buchId, await legeCharakterAn(buchId, 'A', datenbank), bild(), datenbank)
  await loescheBuch(buchId, datenbank)
  expect(await datenbank.inhalte.count() + await datenbank.bilder.count()).toBe(0)
})
