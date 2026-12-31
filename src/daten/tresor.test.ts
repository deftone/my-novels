import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { AppDatenbank } from './db'
import { bereiteVor, speichereNeuenSchluessel, type Vorbereitung } from './schluessel'
import { aendere, entferne, legeAb, lies, STUECK_ZEICHEN } from './tresor'

let vorbereitet: Vorbereitung
let datenbank: AppDatenbank
beforeAll(async () => { vorbereitet = await bereiteVor('lampe wolke dachs trompete') })
beforeEach(async () => {
  datenbank = new AppDatenbank('test-tresor')
  await speichereNeuenSchluessel(vorbereitet, datenbank, { holeNeuestes: async () => {}, hatSchluessel: async () => false })
})
afterEach(async () => { await datenbank.delete() })

const werte = async (liste: string) => (await lies(liste, datenbank)).map((i) => i.lesbar ? i.wert : i.grund)

it('liest, was abgelegt wurde, je Liste getrennt', async () => {
  await legeAb('a', { text: 'Das Pony heißt Claude 🐴', fertig: true }, datenbank)
  await legeAb('b', { text: 'Drache' }, datenbank)
  expect(await werte('a')).toEqual([{ text: 'Das Pony heißt Claude 🐴', fertig: true }])
  expect(await werte('b')).toEqual([{ text: 'Drache' }])
})

it('speichert keinen Klartext, sichtbar sind nur die erlaubten Felder', async () => {
  await legeAb('a', { text: 'Geheimer Drache', fertig: true }, datenbank)
  const [satz] = await datenbank.inhalte.toArray()
  expect(Object.keys(satz!).sort()).toEqual(['angelegtAm', 'geheim', 'gehoertZu', 'id', 'reihenfolge', 'satzId'])
  const roh = satz!.geheim.map((s) => atob(s)).join('') + JSON.stringify(satz)
  expect(roh).not.toMatch(/Geheimer|Drache|text|fertig/)
})

it('hält lange Texte in Stücken unter der Grenze von Dexie Cloud', async () => {
  for (const laenge of [0, 22_000, 22_500, 500_000]) {
    const lang = 'ä'.repeat(laenge / 2)
    const id = await legeAb(`lang-${laenge}`, lang, datenbank)
    const satz = await datenbank.inhalte.get(id)
    expect(satz!.geheim.every((s) => s.length <= STUECK_ZEICHEN)).toBe(true)
    expect(await werte(`lang-${laenge}`)).toEqual([lang])
  }
  expect(STUECK_ZEICHEN).toBeLessThan(32_768)
})

it('zeigt Unlesbares als unlesbar, ohne es zu verändern oder andere zu stören', async () => {
  const id = await legeAb('a', 'kaputt', datenbank)
  await legeAb('a', 'heil', datenbank)
  for (const geheim of [['AAAA'], ['kein base64 !'], []]) {
    await datenbank.inhalte.update(id, { geheim })
    const alle = await lies<string>('a', datenbank)
    expect(alle.find((i) => i.id === id)!.lesbar).toBe(false)
    expect(alle.filter((i) => i.lesbar)).toHaveLength(1)
    expect((await datenbank.inhalte.get(id))!.geheim).toEqual(geheim)
  }
})

it('löscht nur den gewählten Inhalt', async () => {
  const id = await legeAb('a', 'eins', datenbank)
  await legeAb('a', 'zwei', datenbank)
  await entferne(id, datenbank)
  expect(await werte('a')).toEqual(['zwei'])
})

it('speichert ohne Freischaltung nichts', async () => {
  await datenbank.geraeteschluessel.clear()
  await expect(legeAb('a', 'x', datenbank)).rejects.toThrow('noch nicht freigeschaltet')
  expect(await datenbank.inhalte.count()).toBe(0)
})

it('schreibt nicht mit einem Schlüssel, den die anderen Geräte nicht benutzen', async () => {
  await datenbank.schluesselpakete.add({ ...vorbereitet.satz, id: 'aelter', angelegtAm: '2020-01-01T00:00:00.000Z' })
  await expect(legeAb('a', 'x', datenbank)).rejects.toThrow('noch nicht freigeschaltet')
})

it('ändert einen Inhalt an Ort und Stelle und lässt nicht Genanntes stehen', async () => {
  const id = await legeAb('a', { titel: 'alt', bild: 'b1' }, datenbank)
  await legeAb('a', { titel: 'zweites' }, datenbank)
  const vorher = await datenbank.inhalte.get(id)
  await aendere<{ titel: string }>(id, (b) => ({ ...b, titel: 'neu' }), datenbank)
  expect(await werte('a')).toEqual([{ titel: 'neu', bild: 'b1' }, { titel: 'zweites' }])
  expect((await datenbank.inhalte.get(id))!.geheim).not.toEqual(vorher!.geheim)
})

it('überschreibt beim Ändern nichts, was sich nicht lesen lässt', async () => {
  const id = await legeAb('a', 'kaputt', datenbank)
  await datenbank.inhalte.update(id, { geheim: ['AAAA'] })
  await expect(aendere(id, () => 'neu', datenbank)).rejects.toThrow()
  expect((await datenbank.inhalte.get(id))!.geheim).toEqual(['AAAA'])
  await expect(aendere('gibt-es-nicht', () => 'neu', datenbank)).rejects.toThrow('gibt es nicht mehr')
})

it('fügt immer unten an, auch wenn die Uhr des Geräts nachgeht', async () => {
  const id = await legeAb('a', 'eins', datenbank)
  await datenbank.inhalte.update(id, { reihenfolge: Date.now() + 1_000_000 })
  await legeAb('a', 'zwei', datenbank)
  expect(await werte('a')).toEqual(['eins', 'zwei'])
})
