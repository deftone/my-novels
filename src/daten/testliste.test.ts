import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { AppDatenbank } from './db'
import { bereiteVor, speichereNeuenSchluessel, type Vorbereitung } from './schluessel'
import { ergaenzeTesteintrag, ladeTestliste, loescheTesteintrag } from './testliste'

const NAME = 'test-testliste'
let vorbereitet: Vorbereitung
let datenbank: AppDatenbank
beforeAll(async () => { vorbereitet = await bereiteVor('lampe wolke dachs trompete') })
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T12:00:00Z') })
  datenbank = new AppDatenbank(NAME)
  await speichereNeuenSchluessel(vorbereitet, datenbank, { holeNeuestes: async () => {}, hatSchluessel: async () => false })
})
afterEach(async () => {
  vi.useRealTimers()
  await datenbank.delete()
})

const texte = async () => (await ladeTestliste(datenbank)).map((e) => e.lesbar ? e.wert.text : e.grund)

it('zeigt Einträge in der Reihenfolge, in der sie dazukamen', async () => {
  for (const text of ['Zebra', 'Apfel', 'Mond']) {
    await ergaenzeTesteintrag(text, datenbank)
    vi.advanceTimersByTime(1000)
  }
  expect(await texte()).toEqual(['Zebra', 'Apfel', 'Mond'])
})

it('behält Einträge und Schlüssel, wenn die App neu startet', async () => {
  await ergaenzeTesteintrag('Das Pony heißt Claude', datenbank)
  datenbank.close()
  datenbank = new AppDatenbank(NAME)
  expect(await texte()).toEqual(['Das Pony heißt Claude'])
})

it('übergeht leere Eingaben und entfernt Leerzeichen am Rand', async () => {
  await ergaenzeTesteintrag('   ', datenbank)
  await ergaenzeTesteintrag('  Drache ', datenbank)
  expect(await texte()).toEqual(['Drache'])
})

it('löscht nur den gewählten Eintrag', async () => {
  await ergaenzeTesteintrag('Eins', datenbank)
  vi.advanceTimersByTime(1000)
  await ergaenzeTesteintrag('Zwei', datenbank)
  const [erster] = await ladeTestliste(datenbank)
  await loescheTesteintrag(erster!.id, datenbank)
  expect(await texte()).toEqual(['Zwei'])
})
