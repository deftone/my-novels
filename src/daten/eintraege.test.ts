import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { legeBuchAn, loescheBuch } from './buecher'
import { AppDatenbank } from './db'
import { aendereText, ladeEintraege, legeEintragAn, loescheEintrag, setzeErledigt, verschiebeEintrag } from './eintraege'
import { bereiteVor, speichereNeuenSchluessel, type Vorbereitung } from './schluessel'

let vorbereitet: Vorbereitung
let datenbank: AppDatenbank
beforeAll(async () => { vorbereitet = await bereiteVor('lampe wolke dachs trompete') })
beforeEach(async () => {
  datenbank = new AppDatenbank('test-eintraege')
  await speichereNeuenSchluessel(vorbereitet, datenbank, { holeNeuestes: async () => {}, hatSchluessel: async () => false })
})
afterEach(async () => { await datenbank.delete() })

const werte = async (buchId: string) => (await ladeEintraege(buchId, 'gliederung', datenbank)).map((e) => e.lesbar ? e.wert : e.grund)

it('legt leere Einträge unten an und trennt die Bücher', async () => {
  const id = await legeEintragAn('b1', 'gliederung', datenbank)
  await legeEintragAn('b1', 'gliederung', datenbank)
  await legeEintragAn('b2', 'gliederung', datenbank)
  await aendereText(id, 'Das Pony heißt Claude', datenbank)
  expect(await werte('b1')).toEqual([{ text: 'Das Pony heißt Claude', erledigt: false }, { text: '', erledigt: false }])
  expect(await werte('b2')).toHaveLength(1)
})

it('verliert nichts, wenn Text und Haken im selben Moment gespeichert werden', async () => {
  const id = await legeEintragAn('b1', 'gliederung', datenbank)
  await Promise.all([aendereText(id, 'a', datenbank), setzeErledigt(id, true, datenbank), aendereText(id, 'ab', datenbank)])
  expect(await werte('b1')).toEqual([{ text: 'ab', erledigt: true }])
})

it('speichert sehr lange Texte und Zeilenumbrüche unverändert', async () => {
  const lang = 'Es war einmal ein Drache.\n\n  „Hatschi!“ 🐉\n'.repeat(5000)
  const id = await legeEintragAn('b1', 'gliederung', datenbank)
  await aendereText(id, lang, datenbank)
  expect(await werte('b1')).toEqual([{ text: lang, erledigt: false }])
})

it('hält Gliederung und Ideen getrennt', async () => {
  const id = await legeEintragAn('b1', 'ideen', datenbank)
  await aendereText(id, 'Drachen sind allergisch', datenbank)
  expect(await werte('b1')).toEqual([])
  expect(await ladeEintraege('b1', 'ideen', datenbank)).toMatchObject([{ wert: { text: 'Drachen sind allergisch' } }])
})

it('löscht die Einträge zusammen mit dem Buch', async () => {
  const buchId = await legeBuchAn('Drache', datenbank)
  await legeEintragAn(buchId, 'gliederung', datenbank)
  await legeEintragAn(buchId, 'ideen', datenbank)
  await loescheBuch(buchId, datenbank)
  expect(await datenbank.inhalte.count()).toBe(0)
})

it('verschiebt und löscht nur den gewählten Eintrag, auch wenn gerade geschrieben wird', async () => {
  const ids: string[] = []
  for (const text of ['a', 'b', 'c']) {
    const id = await legeEintragAn('b1', 'gliederung', datenbank)
    await aendereText(id, text, datenbank)
    ids.push(id)
  }
  await Promise.all([aendereText(ids[2]!, 'c neu', datenbank), verschiebeEintrag('b1', 'gliederung', ids[2]!, ids[0], datenbank)])
  expect((await werte('b1')).map((e) => typeof e === 'string' ? e : e.text)).toEqual(['a', 'c neu', 'b'])
  await loescheEintrag(ids[0]!, datenbank)
  expect((await werte('b1')).map((e) => typeof e === 'string' ? e : e.text)).toEqual(['c neu', 'b'])
})

it('legt einen gelöschten Eintrag beim Speichern nicht wieder an', async () => {
  const id = await legeEintragAn('b1', 'gliederung', datenbank)
  await loescheEintrag(id, datenbank)
  await expect(aendereText(id, 'zu spät', datenbank)).rejects.toThrow('gibt es nicht mehr')
  expect(await datenbank.inhalte.count()).toBe(0)
})
