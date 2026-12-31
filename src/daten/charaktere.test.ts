import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { legeBuchAn, loescheBuch } from './buecher'
import { benenneCharakterUm, hatListenbild, hatPortrait, ladeCharaktere, ladeFelder, legeCharakterAn, loescheCharakter, setzeFeld, setzeListenbild, setzePortrait, verschiebeCharakter } from './charaktere'
import { ABSCHNITTE, gruppen } from './charakterfelder'
import { AppDatenbank } from './db'
import { bereiteVor, speichereNeuenSchluessel, type Vorbereitung } from './schluessel'
import { legeAb } from './tresor'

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

it('hat für jedes Feld eine eigene Kennung mit dem Abschnitt davor', () => {
  const kennungen = ABSCHNITTE.flatMap((a) => a.felder.map((f) => {
    expect(f.kennung).toMatch(new RegExp(`^${a.kennung}[.][a-z0-9-]+$`))
    return f.kennung
  }))
  expect(new Set(kennungen).size).toBe(kennungen.length)
  expect(kennungen.filter((k) => k.endsWith('.glueck'))).toHaveLength(3)
  expect(ABSCHNITTE.map((a) => a.felder.length)).toEqual([6, 7, 18, 23, 16, 6, 12, 1])
})

it('fasst gleiche Felder zusammen, ohne eines zu verlieren oder umzusortieren', () => {
  for (const { felder } of ABSCHNITTE) expect(gruppen(felder).flat()).toEqual(felder)
  expect(gruppen(ABSCHNITTE.find((a) => a.kennung === 'geist')!.felder).map((g) => [g[0]!.art, g.length])).toEqual([['auswahl', 8], ['regler', 9], ['auswahl', 6]])
})

it('speichert alle Arten von Werten, unterscheidet Mitte von leer und lässt sich leeren', async () => {
  const id = await legeCharakterAn('b1', 'A', datenbank)
  const setze = (feld: string, wert: string | number | boolean | null) => setzeFeld('b1', id, feld, wert, datenbank)
  const werte = async () => (await ladeFelder('b1', id, datenbank)).werte
  await Promise.all([setze('kopf.alter', 'etwa 300'), setze('koerper.stil', 4), setze('glauben.magie', true), setze('geist.nett-gemein', 50)])
  expect(await werte()).toEqual({ 'kopf.alter': 'etwa 300', 'koerper.stil': 4, 'glauben.magie': true, 'geist.nett-gemein': 50 })
  await setze('geist.nett-gemein', null)
  await setze('koerper.energie', null)
  expect(await werte()).toEqual({ 'kopf.alter': 'etwa 300', 'koerper.stil': 4, 'glauben.magie': true, 'geist.nett-gemein': null })
})

it('legt bei schnellen Änderungen nur einen Datensatz an und behält die letzte', async () => {
  const id = await legeCharakterAn('b1', 'A', datenbank)
  await Promise.all(['a', 'ab', 'abc'].map((t) => setzeFeld('b1', id, 'notizen.text', t, datenbank)))
  expect((await ladeFelder('b1', id, datenbank)).werte).toEqual({ 'notizen.text': 'abc' })
  expect(await datenbank.inhalte.count()).toBe(2)
})

it('nimmt bei zwei Datensätzen zum selben Feld den neueren und meldet unlesbare', async () => {
  const id = await legeCharakterAn('b1', 'A', datenbank)
  const liste = `b1/charaktere/${id}/felder`
  await legeAb(liste, { feld: 'kopf.alter', wert: 'neu', geaendert: 2 }, datenbank)
  const alt = await legeAb(liste, { feld: 'kopf.alter', wert: 'alt', geaendert: 1 }, datenbank)
  expect(await ladeFelder('b1', id, datenbank)).toEqual({ werte: { 'kopf.alter': 'neu' }, unlesbar: 0 })
  await setzeFeld('b1', id, 'kopf.alter', 'neuer', datenbank)
  await datenbank.inhalte.update(alt, { geheim: ['AAAA'] })
  expect(await ladeFelder('b1', id, datenbank)).toEqual({ werte: { 'kopf.alter': 'neuer' }, unlesbar: 1 })
})

it('zeigt außen nicht, welche Felder ausgefüllt sind, und löscht sie mit', async () => {
  const id = await legeCharakterAn('b1', 'A', datenbank)
  await setzeFeld('b1', id, 'glauben.magie', true, datenbank)
  await setzePortrait('b1', id, bild(), datenbank)
  expect(JSON.stringify(await datenbank.inhalte.toArray())).not.toContain('magie')
  await loescheCharakter('b1', id, datenbank)
  expect(await hatPortrait('b1', id, datenbank)).toBe(false)
  await expect(setzeFeld('b1', id, 'glauben.magie', true, datenbank)).rejects.toThrow('gibt es nicht mehr')
  expect(await datenbank.inhalte.count()).toBe(0)
})
