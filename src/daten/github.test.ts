import 'fake-indexeddb/auto'
import { createHash } from 'node:crypto'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { AppDatenbank } from './db'
import { gitSumme, holeSicherung, ladeZeitpunkte, leseRepository, sichereAufGithub, sichereWennFaellig, verbinde, type Umgebung } from './github'
import { bereiteVor, speichereNeuenSchluessel, type Vorbereitung } from './schluessel'
import { pruefeStand } from './sicherung'
import { klemmt, ladeZugang, setzeAbstand, trenne, Zugangsdatenbank } from './sicherungszugang'
import { aendere, entferneBild, entferneMitAllem, ersetzeBild, ladeBild, legeAb, lies } from './tresor'
import { ladeBuecher, legeBuchAn, loescheBuch, setzeTitelbild } from './buecher'
import { holeZurueck, sucheFehlendes } from './zurueckholen'
import { oeffnePaket } from './verschluesselung'

const GEHEIMWORT = 'lampe wolke dachs trompete'
const START = new Date('2026-12-24T12:00:00Z')
const nach = (tage: number) => new Date(START.getTime() + tage * 86_400_000)
const summe = (b: Buffer) => createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex')
const ausBase64 = (t: string) => new Uint8Array(Buffer.from(t, 'base64'))

/** Ein nachgebautes GitHub im Speicher, das sich wie die echte Schnittstelle an die Prüfsummen hält. */
class Nachbau {
  privat = true
  /** Antwortet auf passende Aufrufe mit diesem Status. */
  stoerung?: { bei: RegExp; status: number }
  offline = false
  aufrufe: string[] = []
  blobs = new Map<string, Buffer>()
  baeume = new Map<string, Map<string, string>>()
  commits = new Map<string, { baum: string; eltern: string[] }>()
  kopf = 'c0'

  constructor() {
    this.baeume.set('b0', new Map([['README.md', this.lege(Buffer.from('Hallo'))]]))
    this.commits.set('c0', { baum: 'b0', eltern: [] })
  }
  lege(inhalt: Buffer) { const s = summe(inhalt); this.blobs.set(s, inhalt); return s }
  get dateien() { return this.baeume.get(this.commits.get(this.kopf)!.baum)! }
  get daten() { return JSON.parse(this.blobs.get(this.dateien.get('sicherung/daten.json')!)!.toString()) }
  get bilder() { return [...this.dateien.keys()].filter((p) => p.startsWith('sicherung/bilder/')) }
  anzahl(teil: string) { return this.aufrufe.filter((a) => a.includes(teil)).length }

  holen = (async (adresse: string, o: RequestInit) => {
    if (this.offline) throw new TypeError('Failed to fetch')
    const pfad = adresse.replace('https://api.github.com/repos/ich/geheim', '')
    const aufruf = `${o.method} ${pfad}`
    this.aufrufe.push(aufruf)
    if ((o.headers as Record<string, string>).Authorization !== 'Bearer github_pat_1') return new Response('{}', { status: 401 })
    if (this.stoerung?.bei.test(aufruf)) return new Response('{}', { status: this.stoerung.status })
    return Response.json(this.antworte(aufruf, o.body ? JSON.parse(o.body as string) : undefined))
  }) as typeof fetch

  private antworte(aufruf: string, i: any): unknown {
    const letzter = aufruf.split('/').at(-1)!.replace('?recursive=1', '')
    if (aufruf === 'GET ') return { private: this.privat, default_branch: 'main' }
    if (aufruf === 'GET /git/ref/heads/main') return { object: { sha: this.kopf } }
    if (aufruf.startsWith('GET /git/commits/')) return { tree: { sha: this.commits.get(letzter)!.baum } }
    if (aufruf.startsWith('GET /git/trees/')) {
      return { truncated: false, tree: [...this.baeume.get(this.commits.get(letzter)?.baum ?? letzter)!].map(([path, sha]) => ({ path, sha })) }
    }
    if (aufruf.startsWith('GET /commits?path=sicherung/daten.json')) {
      return [...this.commits.keys()].slice(1).reverse().map((sha) => ({ sha, commit: { committer: { date: START.toISOString() } } }))
    }
    // Wie das echte GitHub mit Zeilenumbrüchen im Base64.
    if (aufruf.startsWith('GET /git/blobs/')) return { content: this.blobs.get(letzter)!.toString('base64').replace(/.{60}/g, '$&\n') }
    if (aufruf === 'POST /git/blobs') return { sha: this.lege(Buffer.from(i.content, 'base64')) }
    if (aufruf === 'POST /git/trees') {
      const neu = new Map(this.baeume.get(i.base_tree)!)
      for (const d of i.tree) {
        if (d.sha === null) neu.delete(d.path)
        else neu.set(d.path, d.sha ?? this.lege(Buffer.from(d.content)))
      }
      this.baeume.set(`b${this.baeume.size}`, neu)
      return { sha: `b${this.baeume.size - 1}` }
    }
    if (aufruf === 'POST /git/commits') {
      this.commits.set(`c${this.commits.size}`, { baum: i.tree, eltern: i.parents })
      return { sha: `c${this.commits.size - 1}` }
    }
    if (aufruf === 'PATCH /git/refs/heads/main') { this.kopf = i.sha; return {} }
    throw new Error(`Unerwarteter Aufruf: ${aufruf}`)
  }
}

let vorbereitet: Vorbereitung
let datenbank: AppDatenbank
let zugaenge: Zugangsdatenbank
let hub: Nachbau
let umgebung: Umgebung
const schalteFrei = (d: AppDatenbank) => speichereNeuenSchluessel(vorbereitet, d, { holeNeuestes: async () => {}, hatSchluessel: async () => false })
beforeAll(async () => { vorbereitet = await bereiteVor(GEHEIMWORT) })
beforeEach(async () => {
  datenbank = new AppDatenbank('test-github')
  zugaenge = new Zugangsdatenbank('test-github-zugang')
  hub = new Nachbau()
  umgebung = { datenbank, zugaenge, holen: hub.holen }
  await schalteFrei(datenbank)
})
afterEach(async () => { await Promise.all([datenbank.delete(), zugaenge.delete()]) })

const bild = (text: string) => new Blob([text], { type: 'image/jpeg' })
const verbinden = () => verbinde('ich/geheim', 'github_pat_1', umgebung)
const sichern = (tag = 0) => sichereAufGithub(nach(tag), umgebung)
const faellig = (tag: number, holeNeuestes = async () => {}) => sichereWennFaellig(holeNeuestes, nach(tag), umgebung)

it('versteht Name und Adresse des Repositorys', () => {
  for (const t of [' ich/geheim ', 'https://github.com/ich/geheim.git', 'https://github.com/ich/geheim/']) expect(leseRepository(t)).toBe('ich/geheim')
  // So kommt es auf iPhone und iPad vor: Leerzeichen, Anführungszeichen, unsichtbare Zeichen, Adresse aus Safari.
  for (const t of ['„ich/geheim“', 'ich / geheim', 'ich/geheim\u200b', 'github.com/ich/geheim', 'https://www.github.com/ich/geheim/tree/main?tab=readme']) expect(leseRepository(t)).toBe('ich/geheim')
  expect(leseRepository('ich/mein\u2011geheim')).toBe('ich/mein-geheim')
  for (const t of ['geheim', 'ich@example.com', 'ich/geheim/../fremd']) expect(leseRepository(t)).toBeUndefined()
})

it('lehnt öffentliche und leere Repositorys und falsche Token ab, ohne etwas zu speichern', async () => {
  await expect(verbinde('ich/geheim', 'falsch', umgebung)).rejects.toThrow('abgelaufen')
  hub.stoerung = { bei: /ref/, status: 409 }
  await expect(verbinden()).rejects.toThrow('README')
  hub.stoerung = undefined
  hub.privat = false
  await expect(verbinden()).rejects.toThrow('öffentlich')
  expect(await ladeZugang(zugaenge)).toBeUndefined()
})

it('sagt, was statt des Repositorys im Feld steht, ohne den Token zu zeigen', async () => {
  await expect(verbinde('ich@example.com', 'x', umgebung)).rejects.toThrow('Mailadresse')
  await expect(verbinde('geheim', 'x', umgebung)).rejects.toThrow('Angekommen ist: geheim')
  const fehler = await verbinde('github_pat_123', 'x', umgebung).catch((e: Error) => e)
  expect((fehler as Error).message).toContain('Feld darunter')
  expect((fehler as Error).message).not.toContain('123')
})

it('lässt sich auf einem leeren Gerät nur mit dem Geheimwort wieder öffnen', async () => {
  await legeAb('buecher', { titel: 'Der Drache' }, datenbank)
  const bildId = await ersetzeBild('b/titelbild', bild('Drachenbild'), datenbank)
  await verbinden()
  await sichern()

  const { schluesselpakete: [satz], inhalte, bilder } = hub.daten
  const neu = new AppDatenbank('test-github-neu')
  try {
    const pakete = satz.pakete.map((p: any) => ({ ...p, salt: ausBase64(p.salt), iv: ausBase64(p.iv), daten: ausBase64(p.daten) }))
    await neu.schluesselpakete.add({ ...satz, pakete })
    await neu.inhalte.bulkAdd(inhalte)
    await neu.bilder.add({ ...bilder[0], geheim: new Uint8Array(hub.blobs.get(hub.dateien.get(`sicherung/bilder/${bildId}.bin`)!)!) })
    await expect(oeffnePaket(pakete[0], 'ganz falsches geheimwort')).rejects.toThrow()
    await neu.geraeteschluessel.put({ id: 'daten', satzId: satz.id, schluessel: await oeffnePaket(pakete[0], GEHEIMWORT) })
    expect(await lies('buecher', neu)).toMatchObject([{ lesbar: true, wert: { titel: 'Der Drache' } }])
    const stand = await ladeBild('b/titelbild', neu)
    expect(stand && 'bild' in stand && await stand.bild.text()).toBe('Drachenbild')
  } finally {
    await neu.delete()
  }
})

it('enthält keinen Klartext, keinen Token und nichts, was Dexie Cloud ergänzt', async () => {
  const id = await legeAb('buecher', { titel: 'Drache' }, datenbank)
  await datenbank.inhalte.update(id, { owner: 'mail@example.com' } as object)
  await ersetzeBild('b/titelbild', bild('Drachenbild'), datenbank)
  await verbinden()
  await sichern()
  const text = [...hub.dateien.values()].map((s) => hub.blobs.get(s)!.toString('latin1')).join()
  const geheimtexte = hub.daten.inhalte.flatMap((i: any) => i.geheim).map((s: string) => atob(s)).join()
  expect(text + geheimtexte).not.toMatch(/Drache|titel"|github_pat|example\.com|geraeteschluessel/)
  expect(text).not.toContain(GEHEIMWORT)
})

it('sichert jede Tabelle, die abgeglichen wird', async () => {
  await verbinden()
  await sichern()
  // Wer eine Tabelle ergänzt, muss sie auch in leseStand aufnehmen.
  const tabellen = datenbank.tables.map((t) => t.name).filter((n) => n !== 'geraeteschluessel')
  expect(Object.keys(hub.daten)).toEqual(expect.arrayContaining(tabellen))
})

it('legt alles in einem Commit ab, lädt nur neue Bilder hoch und entfernt gelöschte', async () => {
  await ersetzeBild('a/titelbild', bild('a'), datenbank)
  await ersetzeBild('b/titelbild', bild('b'), datenbank)
  await verbinden()
  await sichern()
  expect(hub.commits.get(hub.kopf)!.eltern).toEqual(['c0'])
  expect([hub.dateien.has('README.md'), hub.bilder.length, hub.anzahl('POST /git/blobs')]).toEqual([true, 2, 2])
  await ersetzeBild('a/titelbild', bild('a2'), datenbank)
  await entferneBild('b/titelbild', datenbank)
  await sichern(1)
  expect([hub.bilder.length, hub.anzahl('POST /git/blobs')]).toEqual([1, 3])
})

it('zählt Bilder, die noch unterwegs sind, und holt sie beim nächsten Mal nach', async () => {
  const id = await ersetzeBild('a/titelbild', bild('a'), datenbank)
  const geheim = (await datenbank.bilder.get(id))!.geheim
  await datenbank.bilder.update(id, { geheim: { verweis: 1 } as never })
  await verbinden()
  await sichern()
  expect((await ladeZugang(zugaenge))!.fehlendeBilder).toBe(1)
  await datenbank.bilder.update(id, { geheim })
  await sichern(1)
  expect([(await ladeZugang(zugaenge))!.fehlendeBilder, hub.bilder.length]).toEqual([0, 1])
})

it('sichert nie ein Gerät, das nicht freigeschaltet ist', async () => {
  await verbinden()
  await datenbank.geraeteschluessel.clear()
  await expect(sichern()).rejects.toThrow('freigeschaltet')
  await datenbank.schluesselpakete.clear()
  await expect(sichern()).rejects.toThrow('freigeschaltet')
  expect(hub.anzahl('POST')).toBe(0)
})

it('lässt bei einem Abbruch die vorige Sicherung stehen und merkt sich den Grund', async () => {
  await verbinden()
  await sichern()
  const vorher = hub.kopf
  hub.stoerung = { bei: /PATCH/, status: 403 }
  await expect(sichern(1)).rejects.toThrow('Read and write')
  expect(hub.kopf).toBe(vorher)
  expect(await ladeZugang(zugaenge)).toMatchObject({ letzteSicherung: START.toISOString(), fehler: expect.stringContaining('Contents') })
  hub.stoerung = undefined
  hub.offline = true
  await expect(sichern(1)).rejects.toThrow('online')
  hub.offline = false
  await sichern(1)
  expect((await ladeZugang(zugaenge))!.fehler).toBeUndefined()
})

it('sichert nicht, wenn das Repository öffentlich geworden oder die Verbindung getrennt ist', async () => {
  await verbinden()
  hub.privat = false
  await expect(sichern()).rejects.toThrow('öffentlich')
  await trenne(zugaenge)
  await expect(sichern()).rejects.toThrow('eingerichtet')
  expect(hub.anzahl('POST')).toBe(0)
})

it('startet bei gleichzeitigen Aufrufen nur eine Sicherung und behält beim neuen Token den Zeitpunkt', async () => {
  await verbinden()
  await Promise.all([sichern(), sichern()])
  expect(hub.anzahl('PATCH')).toBe(1)
  await verbinden()
  expect((await ladeZugang(zugaenge))!.letzteSicherung).toBe(START.toISOString())
})

describe('Automatik', () => {
  it('beginnt erst nach der ersten Sicherung von Hand', async () => {
    expect(await faellig(100)).toBe(false)
    await verbinden()
    expect(await faellig(100)).toBe(false)
    expect(hub.anzahl('POST')).toBe(0)
  })

  it('richtet sich nach dem gewählten Abstand, auch nach einem neuen Token, und sichert nicht doppelt', async () => {
    await verbinden()
    await sichern()
    expect([await faellig(6.9), await faellig(7), await faellig(7)]).toEqual([false, true, false])
    await setzeAbstand(30, zugaenge)
    await verbinden()
    expect([await faellig(36), await faellig(37)]).toEqual([false, true])
  })

  it('holt vorher das Neueste und sichert auch, wenn das nicht gelingt', async () => {
    await verbinden()
    await sichern()
    await faellig(7, async () => { await legeAb('buecher', 'vom anderen Gerät', datenbank) })
    expect(hub.daten.inhalte).toHaveLength(1)
    expect(await faellig(14, () => Promise.reject(new Error('Frist')))).toBe(true)
  })

  it('sichert nicht mehr, wenn während des Abgleichs schon gesichert oder getrennt wurde', async () => {
    await verbinden()
    await sichern()
    expect(await faellig(7, () => sichern(7))).toBe(false)
    expect(await faellig(14, () => trenne(zugaenge))).toBe(false)
    expect(hub.anzahl('PATCH')).toBe(2)
  })

  it('versucht es nach einem Fehler wieder und meldet sich erst nach zwei Tagen auf der Startseite', async () => {
    await verbinden()
    await sichern()
    hub.stoerung = { bei: /GET/, status: 401 }
    await expect(faellig(7)).rejects.toThrow('abgelaufen')
    const zugang = await ladeZugang(zugaenge)
    expect([klemmt(zugang, nach(7)), klemmt(zugang, nach(9))]).toEqual([false, true])
    hub.stoerung = undefined
    expect(await faellig(9)).toBe(true)
    expect(klemmt(await ladeZugang(zugaenge), nach(30))).toBe(false)
  })
})

describe('Zurückholen', () => {
  const hole = async (nr = 0) => holeSicherung((await ladeZeitpunkte(umgebung))[nr]!.sha, umgebung)
  const suche = async (nr = 0) => { const sicherung = await hole(nr); return { sicherung, funde: await sucheFehlendes(sicherung, datenbank) } }
  async function legeBeispielAn() {
    const buch = await legeBuchAn('Der Drache', datenbank)
    await setzeTitelbild(buch, bild('Drachenbild'), datenbank)
    const text = await legeAb(`${buch}/gliederung`, { text: 'Anfang', erledigt: false }, datenbank)
    await verbinden()
    await sichern()
    return { buch, text }
  }

  it('rechnet Prüfsummen wie Git', async () => {
    // Bekannter Wert von: printf 'hello\n' | git hash-object --stdin
    expect(await gitSumme(new TextEncoder().encode('hello\n'))).toBe('ce013625030ba8dba906f756967f9e9ca394464a')
  })

  it('bringt ein gelöschtes Buch mit allem darin genau so zurück, auch aus einem älteren Stand', async () => {
    const { buch } = await legeBeispielAn()
    const vorher = [await datenbank.inhalte.toArray(), await datenbank.bilder.toArray()]
    await loescheBuch(buch, datenbank)
    await sichern(1)
    expect((await suche(0)).funde).toEqual([])
    const { sicherung, funde } = await suche(1)
    expect(funde).toMatchObject([{ titel: 'Der Drache', geloescht: true }])
    expect(await datenbank.inhalte.count()).toBe(0)
    expect(await holeZurueck(funde, sicherung, datenbank)).toEqual({ inhalte: 2, bilder: 1, fehlt: 0 })
    expect([await datenbank.inhalte.toArray(), await datenbank.bilder.toArray()]).toEqual(vorher)
    expect((await suche(1)).funde).toEqual([])
  })

  it('ergänzt nur Fehlendes und lässt Geändertes und Neues, wie es ist', async () => {
    const { buch, text } = await legeBeispielAn()
    await aendere<{ text: string }>(text, (t) => ({ ...t, text: 'Neuer Anfang' }), datenbank)
    await setzeTitelbild(buch, bild('neues Bild'), datenbank)
    await legeBuchAn('Neues Buch', datenbank)
    expect((await suche()).funde).toEqual([])
    await entferneMitAllem(text, text, datenbank)
    const { sicherung, funde } = await suche()
    expect(funde).toMatchObject([{ titel: 'Der Drache', geloescht: false, bilder: [] }])
    await holeZurueck(funde, sicherung, datenbank)
    expect(await werteVon(`${buch}/gliederung`)).toEqual([{ text: 'Anfang', erledigt: false }])
    expect(await ladeBuecher(datenbank)).toHaveLength(2)
    expect(await datenbank.bilder.count()).toBe(1)
  })
  const werteVon = async (liste: string) => (await lies(liste, datenbank)).map((i) => i.lesbar && i.wert)

  it('kommt mit Einträgen ohne Reihenfolge aus den ersten Versionen zurecht', async () => {
    const { satz } = vorbereitet
    await datenbank.inhalte.add({ id: 'alt', gehoertZu: 'testliste', angelegtAm: START.toISOString(), satzId: satz.id, geheim: ['AAAA'] } as never)
    const { buch, text } = await legeBeispielAn()
    await datenbank.inhalte.update(text, { reihenfolge: undefined })
    await sichern(1)
    await loescheBuch(buch, datenbank)
    const { sicherung, funde } = await suche()
    expect(funde).toMatchObject([{ titel: 'Der Drache', geloescht: true }])
    expect(await holeZurueck(funde, sicherung, datenbank)).toEqual({ inhalte: 2, bilder: 1, fehlt: 0 })
    expect((await datenbank.inhalte.get(text))!.reihenfolge).toBeGreaterThan(0)
  })

  it('überspringt kaputte Einträge und behält den Rest', async () => {
    await legeBeispielAn()
    const daten = hub.daten
    daten.inhalte.push({ id: 'kaputt' })
    daten.bilder.push(null)
    const stand = pruefeStand(JSON.stringify(daten))
    expect([stand.inhalte.length, stand.bilder.length, stand.uebersprungen]).toEqual([2, 1, 2])
  })

  it('holt nur gewählte Bücher', async () => {
    const { buch } = await legeBeispielAn()
    const zweites = await legeBuchAn('Zweites', datenbank)
    await sichern(1)
    await loescheBuch(buch, datenbank)
    await loescheBuch(zweites, datenbank)
    const { sicherung, funde } = await suche()
    await holeZurueck(funde.filter((f) => f.buchId === zweites), sicherung, datenbank)
    expect((await ladeBuecher(datenbank)).map((b) => b.id)).toEqual([zweites])
  })

  it('zählt Unlesbares, statt es abzulegen', async () => {
    const { buch } = await legeBeispielAn()
    await loescheBuch(buch, datenbank)
    const { sicherung, funde } = await suche()
    funde[0]!.inhalte.find((i) => i.gehoertZu !== 'buecher')!.geheim = [btoa('x'.repeat(40))]
    expect(await holeZurueck(funde, { ...sicherung, holeBild: async () => undefined }, datenbank)).toEqual({ inhalte: 1, bilder: 0, fehlt: 2 })
  })

  it('ändert nichts, wenn eine Datei beschädigt ankommt', async () => {
    const { buch } = await legeBeispielAn()
    await loescheBuch(buch, datenbank)
    const { sicherung, funde } = await suche()
    hub.blobs.set(hub.dateien.get(hub.bilder[0]!)!, Buffer.from('kaputt'))
    await expect(holeZurueck(funde, sicherung, datenbank)).rejects.toThrow('beschädigt')
    expect(await datenbank.inhalte.count()).toBe(0)
  })

  it('lehnt fremde Dateien und Sicherungen mit anderem Geheimwort ab', async () => {
    await legeBeispielAn()
    const sicherung = await hole()
    await expect(sucheFehlendes({ ...sicherung, stand: { ...sicherung.stand, schluesselpakete: [{ id: 'fremd' }] } }, datenbank)).rejects.toThrow('anderen Geheimwort')
    for (const [text, grund] of [['{', 'beschädigt'], ['{"app":"koch"}', 'keine Sicherung'], ['{"app":"my-novels","format":2}', 'neueren Version'], ['{"app":"my-novels","format":1,"schluesselpakete":[],"inhalte":{}}', 'beschädigt']] as const) {
      expect(() => pruefeStand(text)).toThrow(grund)
    }
  })
})
