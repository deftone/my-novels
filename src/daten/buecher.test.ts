import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { benenneBuchUm, ladeBuecher, legeBuchAn } from './buecher'
import { AppDatenbank } from './db'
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
