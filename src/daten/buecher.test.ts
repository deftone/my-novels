import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { benenneBuchUm, hatTitelbild, ladeBuch, ladeBuecher, legeBuchAn, loescheBuch, setzeTitelbild, verschiebeBuch } from './buecher'
import { AppDatenbank } from './db'
import { legeAb } from './tresor'
import { bereiteVor, speichereNeuenSchluessel, type Vorbereitung } from './schluessel'

const NAME = 'test-buecher'
let vorbereitet: Vorbereitung
let datenbank: AppDatenbank
beforeAll(async () => { vorbereitet = await bereiteVor('lampe wolke dachs trompete') })
beforeEach(async () => {
  datenbank = new AppDatenbank(NAME)
  await speichereNeuenSchluessel(vorbereitet, datenbank, { holeNeuestes: async () => {}, hatSchluessel: async () => false })
})
afterEach(async () => { await datenbank.delete() })

const titel = async () => (await ladeBuecher(datenbank)).map((b) => b.lesbar ? b.wert.titel : b.grund)

it('zeigt neue Bücher unten und behält sie nach einem Neustart', async () => {
  for (const t of ['Zebra auf Reisen', 'Apfelmond', ' Das Pony heißt Claude ']) await legeBuchAn(t, datenbank)
  datenbank.close()
  datenbank = new AppDatenbank(NAME)
  expect(await titel()).toEqual(['Zebra auf Reisen', 'Apfelmond', 'Das Pony heißt Claude'])
})

it('ändert den Titel, ohne die Reihenfolge zu ändern', async () => {
  const id = await legeBuchAn('Drache', datenbank)
  await legeBuchAn('Pony', datenbank)
  await benenneBuchUm(id, 'Drache mit Schnupfen', datenbank)
  expect(await titel()).toEqual(['Drache mit Schnupfen', 'Pony'])
})

it('verlangt einen Titel', async () => {
  await expect(legeBuchAn('  ', datenbank)).rejects.toThrow('Titel')
  const id = await legeBuchAn('Drache', datenbank)
  await expect(benenneBuchUm(id, '', datenbank)).rejects.toThrow('Titel')
  expect(await titel()).toEqual(['Drache'])
})

it('verschiebt nach oben, nach unten und dazwischen', async () => {
  const [a, b, c] = [await legeBuchAn('A', datenbank), await legeBuchAn('B', datenbank), await legeBuchAn('C', datenbank)]
  await verschiebeBuch(c, undefined, datenbank)
  expect(await titel()).toEqual(['C', 'A', 'B'])
  await verschiebeBuch(c, b, datenbank)
  expect(await titel()).toEqual(['A', 'B', 'C'])
  await verschiebeBuch(a, b, datenbank)
  expect(await titel()).toEqual(['B', 'A', 'C'])
  await legeBuchAn('D', datenbank)
  expect(await titel()).toEqual(['B', 'A', 'C', 'D'])
})

it('ändert beim Verschieben nur einen Datensatz', async () => {
  const [a, b, c] = [await legeBuchAn('A', datenbank), await legeBuchAn('B', datenbank), await legeBuchAn('C', datenbank)]
  const vorher = await datenbank.inhalte.bulkGet([a, b])
  await verschiebeBuch(c, a, datenbank)
  expect(await datenbank.inhalte.bulkGet([a, b])).toEqual(vorher)
})

it('findet auch nach sehr vielem Verschieben und bei gleichen Zahlen noch Platz', async () => {
  const ids = [await legeBuchAn('A', datenbank), await legeBuchAn('B', datenbank), await legeBuchAn('C', datenbank)]
  for (const id of ids) await datenbank.inhalte.update(id, { reihenfolge: 5 })
  let folge = (await ladeBuecher(datenbank)).map((b) => b.id)
  for (let i = 0; i < 120; i++) {
    // Immer das letzte in die Mitte, das halbiert jedes Mal den Platz.
    folge = [folge[0]!, folge[2]!, folge[1]!]
    await verschiebeBuch(folge[1]!, folge[0], datenbank)
    expect((await ladeBuecher(datenbank)).map((b) => b.id)).toEqual(folge)
  }
})

it('verschiebt nichts, wenn der Nachbar inzwischen gelöscht ist', async () => {
  const [a, b] = [await legeBuchAn('A', datenbank), await legeBuchAn('B', datenbank)]
  await loescheBuch(a, datenbank)
  await expect(verschiebeBuch(b, a, datenbank)).rejects.toThrow('noch einmal')
  await expect(verschiebeBuch(a, b, datenbank)).rejects.toThrow('noch einmal')
  expect(await titel()).toEqual(['B'])
})

it('löscht ein Buch mit allem darin und sonst nichts', async () => {
  const [a, b] = [await legeBuchAn('A', datenbank), await legeBuchAn('B', datenbank)]
  for (const id of [a, b]) {
    await setzeTitelbild(id, new Blob(['bild']), datenbank)
    await legeAb(`${id}/ideen`, 'Idee', datenbank)
    await legeAb(`${id}/charaktere/x`, 'Text', datenbank)
  }
  await loescheBuch(a, datenbank)
  expect(await titel()).toEqual(['B'])
  expect(await hatTitelbild(b, datenbank)).toBe(true)
  const uebrig = [...await datenbank.inhalte.toArray(), ...await datenbank.bilder.toArray()]
  expect(uebrig.map((s) => s.gehoertZu).sort()).toEqual(['buecher', `${b}/charaktere/x`, `${b}/ideen`, `${b}/titelbild`].sort())
})

it('lädt ein einzelnes Buch, solange es das gibt', async () => {
  const id = await legeBuchAn('Drache', datenbank)
  await legeBuchAn('Pony', datenbank)
  expect(await ladeBuch(id, datenbank)).toMatchObject({ id, wert: { titel: 'Drache' } })
  await loescheBuch(id, datenbank)
  expect(await ladeBuch(id, datenbank)).toBeUndefined()
})
