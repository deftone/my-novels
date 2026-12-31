import { beforeAll, describe, expect, it } from 'vitest'
import {
  entschluessele, EntschluesselungsFehler, erzeugeWiederherstellungscode, legeSchluesselAn, oeffnePaket, pruefeGeheimwort, RUNDEN,
  verschluessele, type Schluesselpaket,
} from './verschluesselung'

// Alles erfunden, nur für die Tests.
const GEHEIMWORT = 'lampe wolke dachs trompete'
const ORT = { tabelle: 'buecher', id: 'buch-1' }
const INHALT = { titel: 'Das Pony heißt Claude 🐴', fertig: true }

let angelegt: Awaited<ReturnType<typeof legeSchluesselAn>>
let mitGeheimwort: Schluesselpaket
let mitCode: Schluesselpaket
beforeAll(async () => {
  angelegt = await legeSchluesselAn(GEHEIMWORT)
  mitGeheimwort = angelegt.pakete.find((p) => p.art === 'geheimwort')!
  mitCode = angelegt.pakete.find((p) => p.art === 'wiederherstellungscode')!
})

function kippeBit(bytes: Uint8Array<ArrayBuffer>, stelle = 0) {
  const kopie = bytes.slice()
  kopie[stelle]! ^= 1
  return kopie
}

describe('Schlüssel', () => {
  it('öffnet auf einem zweiten Gerät dieselben Inhalte mit dem Geheimwort', async () => {
    const geheim = await verschluessele(angelegt.schluessel, INHALT, ORT)
    const zweites = await oeffnePaket(mitGeheimwort, GEHEIMWORT)
    expect(await entschluessele(zweites, geheim, ORT)).toEqual(INHALT)
  })

  it('öffnet dieselben Inhalte mit dem Wiederherstellungscode', async () => {
    const geheim = await verschluessele(angelegt.schluessel, INHALT, ORT)
    const zweites = await oeffnePaket(mitCode, angelegt.wiederherstellungscode)
    expect(await entschluessele(zweites, geheim, ORT)).toEqual(INHALT)
  })

  it('lehnt ein falsches Geheimwort und einen falschen Code ab, ohne sie zu nennen', async () => {
    const falsch = 'lampe wolke dachs posaune'
    const fehler = await oeffnePaket(mitGeheimwort, falsch).catch((e: unknown) => e)
    expect(fehler).toBeInstanceOf(EntschluesselungsFehler)
    expect((fehler as Error).message).toBe('Das Geheimwort stimmt nicht.')
    await expect(oeffnePaket(mitCode, erzeugeWiederherstellungscode())).rejects.toThrow('Der Wiederherstellungscode stimmt nicht.')
  })

  it('verzeiht Großschreibung und Leerzeichen, wie iOS sie einfügt', async () => {
    await expect(oeffnePaket(mitGeheimwort, ' Lampe  wolke Dachs trompete ')).resolves.toBeDefined()
    const abgetippt = angelegt.wiederherstellungscode.toLowerCase().replaceAll('-', ' ').replaceAll('0', 'o').replaceAll('1', 'l')
    await expect(oeffnePaket(mitCode, abgetippt)).resolves.toBeDefined()
  })

  it('bemerkt veränderte Pakete', async () => {
    await expect(oeffnePaket({ ...mitGeheimwort, daten: kippeBit(mitGeheimwort.daten) }, GEHEIMWORT)).rejects.toThrow(EntschluesselungsFehler)
    await expect(oeffnePaket({ ...mitGeheimwort, salt: kippeBit(mitGeheimwort.salt) }, GEHEIMWORT)).rejects.toThrow(EntschluesselungsFehler)
    await expect(oeffnePaket({ ...mitGeheimwort, runden: 1000 }, GEHEIMWORT)).rejects.toThrow(EntschluesselungsFehler)
  })

  it('gibt den Datenschlüssel nie heraus', async () => {
    for (const schluessel of [angelegt.schluessel, await oeffnePaket(mitGeheimwort, GEHEIMWORT)]) {
      expect(schluessel.extractable).toBe(false)
      await expect(crypto.subtle.exportKey('raw', schluessel)).rejects.toThrow()
    }
  })

  it('merkt sich Verfahren und Runden und nimmt für jedes Paket ein eigenes Salt', () => {
    expect(mitGeheimwort).toMatchObject({ ableitung: 'PBKDF2-SHA-256', runden: RUNDEN })
    expect(RUNDEN).toBeGreaterThanOrEqual(600_000)
    expect(mitGeheimwort.salt).not.toEqual(mitCode.salt)
  })
})

describe('Inhalte', () => {
  it('ergibt bei jedem Speichern einen anderen Geheimtext ohne lesbaren Text', async () => {
    const [a, b] = await Promise.all([1, 2].map(() => verschluessele(angelegt.schluessel, INHALT, ORT)))
    expect(a!.iv).not.toEqual(b!.iv)
    expect(a!.daten).not.toEqual(b!.daten)
    expect(new TextDecoder().decode(a!.daten)).not.toMatch(/titel|Pony|fertig/)
  })

  it('verarbeitet leere und sehr lange Texte', async () => {
    for (const text of ['', 'Es war einmal ein Drache. '.repeat(40_000)]) {
      expect(await entschluessele(angelegt.schluessel, await verschluessele(angelegt.schluessel, text, ORT), ORT)).toBe(text)
    }
  })

  it('bemerkt veränderte Daten', async () => {
    const geheim = await verschluessele(angelegt.schluessel, INHALT, ORT)
    const veraendert = [
      { ...geheim, daten: kippeBit(geheim.daten) },
      { ...geheim, daten: kippeBit(geheim.daten, geheim.daten.length - 1) },
      { ...geheim, daten: geheim.daten.slice(0, -1) },
      { ...geheim, iv: kippeBit(geheim.iv) },
    ]
    for (const v of veraendert) await expect(entschluessele(angelegt.schluessel, v, ORT)).rejects.toThrow(EntschluesselungsFehler)
  })

  it('öffnet einen Inhalt nur in seiner Tabelle und unter seiner ID', async () => {
    const geheim = await verschluessele(angelegt.schluessel, INHALT, ORT)
    await expect(entschluessele(angelegt.schluessel, geheim, { ...ORT, id: 'buch-2' })).rejects.toThrow(EntschluesselungsFehler)
    await expect(entschluessele(angelegt.schluessel, geheim, { ...ORT, tabelle: 'ideen' })).rejects.toThrow(EntschluesselungsFehler)
  })

  it('lässt sich mit einem fremden Schlüssel nicht öffnen', async () => {
    const fremd = await legeSchluesselAn(GEHEIMWORT)
    const geheim = await verschluessele(angelegt.schluessel, INHALT, ORT)
    await expect(entschluessele(fremd.schluessel, geheim, ORT)).rejects.toThrow(EntschluesselungsFehler)
  })
})

describe('Geheimwort und Code', () => {
  it('lehnt zu kurze und zu einfache Geheimwörter ab', async () => {
    expect(pruefeGeheimwort(GEHEIMWORT)).toBeUndefined()
    expect(pruefeGeheimwort('pony')).toContain('zu kurz')
    expect(pruefeGeheimwort(`pony${' '.repeat(20)}`)).toContain('zu kurz')
    expect(pruefeGeheimwort('a'.repeat(30))).toContain('zu einfach')
    await expect(legeSchluesselAn('pony')).rejects.toThrow('zu kurz')
  })

  it('erzeugt Codes aus 28 Zeichen zu je 5 Bit, jedes Mal andere', () => {
    const codes = Array.from({ length: 200 }, erzeugeWiederherstellungscode)
    for (const code of codes) expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{4}$/)
    expect(new Set(codes).size).toBe(200)
  })
})
