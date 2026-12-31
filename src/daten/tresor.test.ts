import 'fake-indexeddb/auto'
import { liveQuery } from 'dexie'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { AppDatenbank } from './db'
import { bereiteVor, speichereNeuenSchluessel, type Vorbereitung } from './schluessel'
import { aendere, entferneBild, entferneMitAllem, ersetzeBild, hatBild, ladeBild, legeAb, lies, setzeAusschnitt, STUECK_ZEICHEN } from './tresor'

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
  await entferneMitAllem(id, id, datenbank)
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

const alsBild = (...bytes: number[]) => new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' })
const bildBytes = async (gehoertZu: string) => {
  const stand = await ladeBild(gehoertZu, datenbank)
  return stand && 'bild' in stand ? [...new Uint8Array(await stand.bild.arrayBuffer())] : stand
}

it('ersetzt ein Bild, ohne das alte oder fremde liegen zu lassen oder zu löschen', async () => {
  expect(await bildBytes('b1/titelbild')).toBeUndefined()
  await ersetzeBild('b2/titelbild', alsBild(9), datenbank)
  await ersetzeBild('b1/titelbild', alsBild(1, 2, 3), datenbank)
  await ersetzeBild('b1/titelbild', alsBild(4, 5, 6), datenbank)
  expect(await bildBytes('b1/titelbild')).toEqual([4, 5, 6])
  expect(await datenbank.bilder.count()).toBe(2)
  expect(await hatBild('b1/titelbild', datenbank)).toBe(true)
  await entferneBild('b1/titelbild', datenbank)
  expect(await bildBytes('b1/titelbild')).toBeUndefined()
  expect(await bildBytes('b2/titelbild')).toEqual([9])
})

it('merkt sich den Ausschnitt nur für genau dieses Bild und überträgt das Bild dafür nicht neu', async () => {
  const lade = async () => { const s = await ladeBild('b1/titelbild', datenbank); return s && 'bild' in s ? s.ausschnitt : s }
  const erstes = await ersetzeBild('b1/titelbild', alsBild(1), datenbank)
  expect(await lade()).toBeUndefined()
  const vorher = await datenbank.bilder.toArray()
  await Promise.all([setzeAusschnitt('b1/titelbild', erstes, { x: 0.1, y: 0.2, zoom: 2 }, datenbank), setzeAusschnitt('b1/titelbild', erstes, { x: 0.7, y: 1, zoom: 3 }, datenbank)])
  expect(await lade()).toEqual({ x: 0.7, y: 1, zoom: 3 })
  expect(await datenbank.bilder.toArray()).toEqual(vorher)
  const saetze = await datenbank.inhalte.toArray()
  expect(saetze).toHaveLength(1)
  expect(Object.keys(saetze[0]!).sort()).toEqual(['angelegtAm', 'geheim', 'gehoertZu', 'id', 'reihenfolge', 'satzId'])
  await ersetzeBild('b1/titelbild', alsBild(2), datenbank)
  expect(await lade()).toBeUndefined()
  await expect(setzeAusschnitt('b1/titelbild', erstes, { x: 0, y: 0, zoom: 1 }, datenbank)).rejects.toThrow('gibt es nicht mehr')
  await entferneMitAllem('b1', 'b1', datenbank)
  expect(await datenbank.inhalte.count() + await datenbank.bilder.count()).toBe(0)
})

it('meldet einen neuen Ausschnitt sofort an die offene Seite', async () => {
  const id = await ersetzeBild('b1/titelbild', alsBild(1), datenbank)
  const gesehen: (number | undefined)[] = []
  const beobachtung = liveQuery(() => ladeBild('b1/titelbild', datenbank)).subscribe((s) => { gesehen.push(s && 'bild' in s ? s.ausschnitt?.zoom : -1) })
  await vi.waitFor(() => expect(gesehen).toEqual([undefined]))
  await setzeAusschnitt('b1/titelbild', id, { x: 0, y: 0, zoom: 2 }, datenbank)
  await vi.waitFor(() => expect(gesehen.at(-1)).toBe(2))
  await setzeAusschnitt('b1/titelbild', id, { x: 0, y: 0, zoom: 3 }, datenbank)
  await vi.waitFor(() => expect(gesehen.at(-1)).toBe(3))
  beobachtung.unsubscribe()
})

it('speichert Bilder verschlüsselt', async () => {
  const klar = Array.from({ length: 200 }, (_, i) => i)
  await ersetzeBild('b1/titelbild', alsBild(...klar), datenbank)
  const [satz] = await datenbank.bilder.toArray()
  expect(Object.keys(satz!).sort()).toEqual(['angelegtAm', 'geheim', 'gehoertZu', 'id', 'satzId'])
  expect(Buffer.from(satz!.geheim).includes(Buffer.from(klar.slice(0, 8)))).toBe(false)
})

it('nimmt bei zwei Bildern das neuere und meldet fehlende oder beschädigte', async () => {
  await ersetzeBild('b1/titelbild', alsBild(1), datenbank)
  const [satz] = await datenbank.bilder.toArray()
  await datenbank.bilder.add({ ...satz!, id: 'neuer', angelegtAm: '2099-01-01T00:00:00.000Z' })
  // Der Geheimtext gehört zu einer anderen ID und lässt sich deshalb nicht öffnen.
  expect(await bildBytes('b1/titelbild')).toMatchObject({ id: 'neuer', fehlt: expect.stringContaining('nicht entschlüsseln') })
  // So sieht ein Datensatz aus, dessen Bild Dexie Cloud noch nicht heruntergeladen hat.
  await datenbank.bilder.update('neuer', { geheim: { _bt: 'Uint8Array', ref: '1:x', size: 5000 } as never })
  expect(await bildBytes('b1/titelbild')).toMatchObject({ fehlt: 'Das Bild ist noch unterwegs.' })
})
