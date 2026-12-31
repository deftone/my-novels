import 'fake-indexeddb/auto'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { AppDatenbank } from './db'
import {
  bereiteVor, bestimmeStand, ladeGeraeteschluessel, ladeSchluesselsatz, schalteFrei, speichereNeuenSchluessel, werteAntwortAus, type Server,
  type Vorbereitung,
} from './schluessel'
import { entschluessele, verschluessele } from './verschluesselung'

const GEHEIMWORT = 'lampe wolke dachs trompete'
const ORT = { tabelle: 'buecher', id: 'buch-1' }
const leererServer: Server = { holeNeuestes: async () => {}, hatSchluessel: async () => false }

let vorbereitet: Vorbereitung
let erstes: AppDatenbank
let zweites: AppDatenbank
beforeAll(async () => { vorbereitet = await bereiteVor(GEHEIMWORT) })
beforeEach(() => { erstes = new AppDatenbank('test-schluessel-1'); zweites = new AppDatenbank('test-schluessel-2') })
afterEach(async () => { await Promise.all([erstes.delete(), zweites.delete()]) })

const stand = async (datenbank: AppDatenbank) => bestimmeStand({
  angemeldet: true, abgeglichen: true, satz: await ladeSchluesselsatz(datenbank), geraet: await ladeGeraeteschluessel(datenbank),
})

describe('erstes Gerät', () => {
  it('speichert beim Vorbereiten noch nichts und ist danach offen', async () => {
    expect(await stand(erstes)).toBe('neu')
    await speichereNeuenSchluessel(vorbereitet, erstes, leererServer)
    expect(await stand(erstes)).toBe('offen')
  })

  it('speichert weder Geheimwort noch Code', async () => {
    await speichereNeuenSchluessel(vorbereitet, erstes, leererServer)
    const satz = await ladeSchluesselsatz(erstes)
    const alles = JSON.stringify(satz, (_k, v: unknown) => v instanceof Uint8Array ? new TextDecoder().decode(v) : v)
    expect(alles).not.toContain('lampe')
    expect(alles).not.toContain(vorbereitet.wiederherstellungscode)
    expect((await ladeGeraeteschluessel(erstes))!.schluessel.extractable).toBe(false)
  })

  it('legt keinen zweiten Schlüssel an, wenn der Abgleich einen bringt', async () => {
    const server: Server = { ...leererServer, holeNeuestes: async () => { await erstes.schluesselpakete.add({ ...vorbereitet.satz, id: 'fremd' }) } }
    await expect(speichereNeuenSchluessel(vorbereitet, erstes, server)).rejects.toThrow('anderen Gerät')
    expect(await erstes.schluesselpakete.toCollection().primaryKeys()).toEqual(['fremd'])
    expect(await stand(erstes)).toBe('gesperrt')
  })

  it('legt nichts an, wenn nur der Server einen kennt oder nicht erreichbar ist', async () => {
    const offline = async () => { throw new Error('offline') }
    const server: Server[] = [
      { ...leererServer, hatSchluessel: async () => true }, { ...leererServer, hatSchluessel: offline }, { ...leererServer, holeNeuestes: offline },
    ]
    for (const s of server) await expect(speichereNeuenSchluessel(vorbereitet, erstes, s)).rejects.toThrow()
    expect(await erstes.schluesselpakete.count()).toBe(0)
    expect(await erstes.geraeteschluessel.count()).toBe(0)
  })
})

describe('zweites Gerät', () => {
  beforeEach(async () => {
    await speichereNeuenSchluessel(vorbereitet, erstes, leererServer)
    await zweites.schluesselpakete.bulkAdd(await erstes.schluesselpakete.toArray())
  })

  for (const art of ['geheimwort', 'wiederherstellungscode'] as const) {
    it(`liest nach der Eingabe (${art}) dieselben Inhalte`, async () => {
      expect(await stand(zweites)).toBe('gesperrt')
      await schalteFrei(art, art === 'geheimwort' ? GEHEIMWORT : vorbereitet.wiederherstellungscode, zweites)
      expect(await stand(zweites)).toBe('offen')
      const geheim = await verschluessele((await ladeGeraeteschluessel(erstes))!.schluessel, 'Drache', ORT)
      expect(await entschluessele((await ladeGeraeteschluessel(zweites))!.schluessel, geheim, ORT)).toBe('Drache')
    })
  }

  it('bleibt bei falschem Geheimwort gesperrt', async () => {
    await expect(schalteFrei('geheimwort', 'lampe wolke dachs posaune', zweites)).rejects.toThrow('stimmt nicht')
    expect(await stand(zweites)).toBe('gesperrt')
  })

  it('einigt sich bei zwei Schlüsseln auf den älteren und löscht keinen', async () => {
    await erstes.schluesselpakete.add({ ...vorbereitet.satz, id: 'aelter', angelegtAm: '2020-01-01T00:00:00.000Z' })
    expect((await ladeSchluesselsatz(erstes))!.id).toBe('aelter')
    expect(await stand(erstes)).toBe('gesperrt')
    expect(await erstes.schluesselpakete.count()).toBe(2)
  })
})

it('bietet vor dem Abgleich nie ein neues Geheimwort an', () => {
  expect(bestimmeStand({ angemeldet: false, abgeglichen: false, satz: undefined, geraet: undefined })).toBe('abgemeldet')
  expect(bestimmeStand({ angemeldet: true, abgeglichen: false, satz: undefined, geraet: undefined })).toBe('wartet')
})

it('wertet nur eindeutige Antworten des Servers als „kein Schlüssel“', () => {
  expect(werteAntwortAus(200, '[]')).toBe(false)
  expect(werteAntwortAus(422, "Primary key for table 'schluesselpakete' not known. Please let a client sync")).toBe(false)
  expect(werteAntwortAus(200, '[{"id":"x"}]')).toBe(true)
  for (const [status, text] of [[401, 'Not authenticated'], [500, ''], [200, '{}'], [200, '<html>'], [422, 'anderes']] as const) {
    expect(() => werteAntwortAus(status, text)).toThrow('unerwartet')
  }
})
