import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { legeBuchAn, loescheBuch } from './buecher'
import { AppDatenbank } from './db'
import { benenneKarteUm, hatKartenbild, ladeKarten, ladeKartenbild, legeKarteAn, loescheKarte, setzeKartenausschnitt, setzeKartenbild, verschiebeKarte } from './karten'
import { ersetzeStriche, ladeStriche, legeStrichAb, type Strich } from './striche'
import type { Inhalt } from './tresor'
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

const strich = (x: number): Strich => ({ farbe: '#b3261e', dicke: 0.004, punkte: [x, 0, x, 10] })

it('behält die Reihenfolge schneller Striche, auch nach Radieren und Zurückholen', async () => {
  const karte = await legeKarteAn('b1', 'A', datenbank)
  const ids = await Promise.all([1, 2, 3].map((x) => legeStrichAb('b1', karte, strich(x), datenbank)))
  const gemerkt = new Map<string, Inhalt<Strich>>()
  expect((await ladeStriche('b1', karte, gemerkt, datenbank)).map((s) => s.strich.punkte[0])).toEqual([1, 2, 3])
  const hole = await ersetzeStriche('b1', karte, new Map([[ids[0]!, []], [ids[1]!, [{ id: 'r1', strich: strich(21) }, { id: 'r2', strich: strich(22) }]], ['fort', [{ id: 'r3', strich: strich(9) }]]]), datenbank)
  expect((await ladeStriche('b1', karte, gemerkt, datenbank)).map((s) => s.strich.punkte[0])).toEqual([21, 22, 3])
  await hole()
  // Ein zweites Mal schadet nicht, zum Beispiel nach einem Fehler.
  await hole()
  expect((await ladeStriche('b1', karte, undefined, datenbank)).map((s) => [s.id, s.strich.punkte[0]])).toEqual([[ids[0], 1], [ids[1], 2], [ids[2], 3]])
  expect(await namen('b1')).toEqual(['A'])
})

it('behält das Gemalte beim Austausch des Bildes und löscht es mit der Karte', async () => {
  const [a, b] = [await legeKarteAn('b1', 'A', datenbank), await legeKarteAn('b1', 'B', datenbank)]
  for (const id of [a, b]) {
    await setzeKartenbild('b1', id, bild(), datenbank)
    await legeStrichAb('b1', id, strich(1), datenbank)
  }
  await setzeKartenbild('b1', a, bild(), datenbank)
  expect(await ladeStriche('b1', a, undefined, datenbank)).toHaveLength(1)
  await loescheKarte('b1', a, datenbank)
  expect(await ladeStriche('b1', a, undefined, datenbank)).toHaveLength(0)
  expect(await ladeStriche('b1', b, undefined, datenbank)).toHaveLength(1)
})
