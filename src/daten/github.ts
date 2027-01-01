import { db, type AppDatenbank } from './db'
import { VerstaendlicherFehler } from './fehler'
import { alsBase64, leseBild, leseStand, pruefeStand, type GepruefterStand } from './sicherung'
import type { Bytes } from './verschluesselung'
import { istFaellig, ladeZugang, zugangsdb, type GithubZugang, type Zugangsdatenbank } from './sicherungszugang'

/** Sicherung in ein privates GitHub-Repository. Vorlage ist github.ts aus der Koch-App. */

const DATEN = 'sicherung/daten.json'
const BILD_PFAD = /^sicherung\/bilder\/[\w-]+\.bin$/
const bildpfad = (id: string) => `sicherung/bilder/${id}.bin`
const FRIST_MS = 60_000

type Holen = typeof fetch
type Anfrage = <T>(methode: 'GET' | 'POST' | 'PATCH', pfad: string, inhalt?: unknown) => Promise<T>

/** Womit gearbeitet wird. Tests setzen hier eigene Datenbanken und ein nachgebautes GitHub ein. */
export interface Umgebung {
  datenbank: AppDatenbank
  zugaenge: Zugangsdatenbank
  holen: Holen
}
const ECHT: Umgebung = { datenbank: db, zugaenge: zugangsdb, holen: (...a) => fetch(...a) }

/**
 * Nimmt „besitzer/name“ oder die Adresse aus dem Browser und liefert „besitzer/name“.
 * Verzeiht, was iOS beim Tippen und Einfügen ergänzt: Leerzeichen, unsichtbare Zeichen, Anführungszeichen und andere Striche.
 */
export function leseRepository(eingabe: string): string | undefined {
  const text = eingabe.replace(/[\s\p{Cf}"'„“”‚‘’«»]/gu, '').replace(/\p{Pd}/gu, '-')
  const adresse = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+\/[^/?#]+)/i.exec(text)
  const name = (adresse?.[1] ?? text).replace(/\/$/, '').replace(/\.git$/, '')
  return /^[\w-]+\/[\w.-]+$/.test(name) ? name : undefined
}

/** Sagt, was im Feld steht, denn auf dem iPad füllt es manchmal der Passwortmanager aus. */
function erklaereEingabe(eingabe: string): string {
  if (/github_pat_|ghp_/.test(eingabe)) return 'Im Feld „Repository“ steht der Token. Er gehört in das Feld darunter.'
  if (eingabe.includes('@')) return 'Im Feld „Repository“ steht eine Mailadresse, vielleicht vom Passwortmanager. Bitte ersetze sie durch „besitzer/name“.'
  return `Bitte gib das Repository als „besitzer/name“ ein. Angekommen ist: ${eingabe.trim().slice(0, 80)}`
}

/** Prüft den Zugang und speichert ihn erst, wenn er funktioniert. */
export async function verbinde(eingabe: string, token: string, { zugaenge, holen }: Umgebung = ECHT): Promise<void> {
  const repository = leseRepository(eingabe)
  if (!repository) throw new VerstaendlicherFehler(erklaereEingabe(eingabe))
  if (!/^[\w-]+$/.test(token.trim())) throw new VerstaendlicherFehler('Das sieht nicht wie ein Token aus. Bitte kopiere ihn noch einmal.')
  const zugang: GithubZugang = { id: 'haupt', repository, token: token.trim() }
  const frage = anfrage(zugang, holen)
  await ladeKopf(frage, await ladeZweig(frage))
  await zugaenge.transaction('rw', zugaenge.github, async () => {
    const alt = await ladeZugang(zugaenge)
    // Beim Erneuern des Tokens läuft die Automatik weiter, bei einem anderen Repository beginnt sie neu.
    await zugaenge.github.put(alt?.repository === repository ? { ...alt, token: zugang.token, fehler: undefined } : zugang)
  })
}

let laufend: Promise<void> | undefined

/** Sichert auf GitHub. Läuft schon eine Sicherung, wird auf diese gewartet. */
export function sichereAufGithub(jetzt = new Date(), umgebung: Umgebung = ECHT): Promise<void> {
  laufend ??= sichere(jetzt, umgebung).finally(() => { laufend = undefined })
  return laufend
}

/**
 * Sichert nur, wenn der gewählte Abstand um ist. Ergibt, ob gesichert wurde.
 * `holeNeuestes` läuft vorher, damit auch dabei ist, was auf anderen Geräten geschrieben wurde.
 */
export async function sichereWennFaellig(holeNeuestes: () => Promise<void>, jetzt = new Date(), umgebung: Umgebung = ECHT): Promise<boolean> {
  if (!istFaellig(await ladeZugang(umgebung.zugaenge), jetzt)) return false
  // Ohne Abgleich wird trotzdem gesichert, was auf diesem Gerät ist.
  await holeNeuestes().catch(() => undefined)
  // Noch einmal fragen: Inzwischen kann schon gesichert oder getrennt worden sein.
  if (!istFaellig(await ladeZugang(umgebung.zugaenge), jetzt)) return false
  await sichereAufGithub(jetzt, umgebung)
  return true
}

async function sichere(jetzt: Date, { datenbank, zugaenge, holen }: Umgebung): Promise<void> {
  const zugang = await ladeZugang(zugaenge)
  if (!zugang) throw new VerstaendlicherFehler('GitHub ist noch nicht eingerichtet.')
  let fehlendeBilder: number
  try {
    fehlendeBilder = await ladeHoch(anfrage(zugang, holen), datenbank, jetzt)
  } catch (e) {
    const fehler = e instanceof VerstaendlicherFehler ? e : new VerstaendlicherFehler('Die Sicherung auf GitHub hat nicht geklappt.', { cause: e })
    await zugaenge.github.update('haupt', { fehler: fehler.message })
    throw fehler
  }
  // update statt put: Wurde GitHub inzwischen getrennt, darf der Zugang nicht wiederkommen.
  await zugaenge.github.update('haupt', { letzteSicherung: jetzt.toISOString(), fehlendeBilder, fehler: undefined })
}

/**
 * Legt einen einzigen Commit mit allen Änderungen an. Erst der letzte Aufruf macht ihn gültig,
 * bei einem Abbruch bleibt also die vorige Sicherung stehen. Ergibt die Zahl der Bilder, die noch fehlen.
 */
async function ladeHoch(frage: Anfrage, datenbank: AppDatenbank, jetzt: Date): Promise<number> {
  const zweig = await ladeZweig(frage)
  const kopf = await ladeKopf(frage, zweig)
  const { tree } = await frage<{ tree: { sha: string } }>('GET', `/git/commits/${kopf}`)
  const { tree: dateien, truncated } =
    await frage<{ tree: { path: string }[]; truncated: boolean }>('GET', `/git/trees/${tree.sha}?recursive=1`)
  if (truncated) throw new VerstaendlicherFehler('Im Repository liegen zu viele Dateien.')

  const stand = await leseStand(jetzt, datenbank)
  const vorhanden = new Set(dateien.map((d) => d.path))
  const gebraucht = new Set(stand.bilder.map((b) => bildpfad(b.id)))
  const aenderungen: object[] = []
  let fehlend = 0
  for (const { id } of stand.bilder) {
    // Ein Bild wird nie geändert, nur durch ein neues mit neuer ID ersetzt. Was schon da ist, bleibt deshalb.
    if (vorhanden.has(bildpfad(id))) continue
    const bytes = await leseBild(id, datenbank)
    if (!bytes) { fehlend++; continue }
    const { sha } = await frage<{ sha: string }>('POST', '/git/blobs', { content: alsBase64(bytes), encoding: 'base64' })
    aenderungen.push({ path: bildpfad(id), mode: '100644', type: 'blob', sha })
  }
  // Gelöschte Bilder verschwinden aus dem neuen Stand, in älteren Commits bleiben sie erhalten.
  for (const pfad of vorhanden) {
    if (BILD_PFAD.test(pfad) && !gebraucht.has(pfad)) aenderungen.push({ path: pfad, mode: '100644', type: 'blob', sha: null })
  }
  aenderungen.push({ path: DATEN, mode: '100644', type: 'blob', content: JSON.stringify(stand, null, 1) })

  const baum = await frage<{ sha: string }>('POST', '/git/trees', { base_tree: tree.sha, tree: aenderungen })
  const commit = await frage<{ sha: string }>('POST', '/git/commits', {
    message: `Sicherung vom ${jetzt.toLocaleDateString('de-DE')}`, tree: baum.sha, parents: [kopf],
  })
  await frage('PATCH', `/git/refs/heads/${zweig}`, { sha: commit.sha })
  return fehlend
}

// --- Zurückholen ---

/** Ein Commit, aus dem sich etwas zurückholen lässt. */
export interface Zeitpunkt { sha: string; zeit: string }

/** Die letzten 100 Sicherungen, neueste zuerst. */
export async function ladeZeitpunkte(umgebung: Umgebung = ECHT): Promise<Zeitpunkt[]> {
  const frage = await fragen(umgebung)
  const commits = await frage<{ sha: string; commit: { committer: { date: string } } }[]>('GET', `/commits?path=${DATEN}&per_page=100`)
  return commits.map((c) => ({ sha: c.sha, zeit: c.commit.committer.date }))
}

export interface GeholteSicherung {
  stand: GepruefterStand
  /** Ergibt undefined, wenn das Bild schon beim Sichern fehlte. */
  holeBild(id: string): Promise<Bytes | undefined>
}

/** Holt einen Stand und prüft ihn. In der App ändert sich dabei nichts, Bilder kommen erst auf Abruf. */
export async function holeSicherung(sha: string, umgebung: Umgebung = ECHT): Promise<GeholteSicherung> {
  const frage = await fragen(umgebung)
  const { tree, truncated } = await frage<{ tree: { path: string; sha: string }[]; truncated: boolean }>('GET', `/git/trees/${sha}?recursive=1`)
  if (truncated) throw new VerstaendlicherFehler('Im Repository liegen zu viele Dateien.')
  const summen = new Map(tree.map((d) => [d.path, d.sha]))
  const hole = async (pfad: string): Promise<Bytes | undefined> => {
    const summe = summen.get(pfad)
    if (!summe) return undefined
    const { content } = await frage<{ content: string }>('GET', `/git/blobs/${summe}`)
    // GitHub bricht Base64 in Zeilen um.
    const bytes = Uint8Array.from(atob(content.replace(/\s/g, '')), (z) => z.charCodeAt(0))
    if (await gitSumme(bytes) !== summe) throw new VerstaendlicherFehler('Eine Datei kam beschädigt an. Bitte versuche es noch einmal.')
    return bytes
  }
  const daten = await hole(DATEN)
  if (!daten) throw new VerstaendlicherFehler('In diesem Stand liegt keine Sicherung.')
  return { stand: pruefeStand(new TextDecoder().decode(daten)), holeBild: (id) => hole(bildpfad(id)) }
}

async function fragen({ zugaenge, holen }: Umgebung): Promise<Anfrage> {
  const zugang = await ladeZugang(zugaenge)
  if (!zugang) throw new VerstaendlicherFehler('GitHub ist noch nicht eingerichtet.')
  return anfrage(zugang, holen)
}

/** Die Prüfsumme, die auch Git für eine Datei mit diesem Inhalt berechnet. */
export async function gitSumme(bytes: Uint8Array): Promise<string> {
  const kopf = new TextEncoder().encode(`blob ${bytes.length}\0`)
  const alles = new Uint8Array(kopf.length + bytes.length)
  alles.set(kopf)
  alles.set(bytes, kopf.length)
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', alles)), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Liefert den Hauptzweig. In ein öffentliches Repository darf nie gesichert werden, deshalb jedes Mal prüfen. */
async function ladeZweig(frage: Anfrage): Promise<string> {
  const info = await frage<{ private: boolean; default_branch: string }>('GET', '')
  if (info.private !== true) throw new VerstaendlicherFehler('Das Repository ist öffentlich. Bitte stelle es auf GitHub auf „Private“.')
  return info.default_branch
}

async function ladeKopf(frage: Anfrage, zweig: string): Promise<string> {
  return (await frage<{ object: { sha: string } }>('GET', `/git/ref/heads/${zweig}`)).object.sha
}

function anfrage(zugang: GithubZugang, holen: Holen): Anfrage {
  return async <T>(methode: string, pfad: string, inhalt?: unknown): Promise<T> => {
    let antwort: Response
    try {
      antwort = await holen(`https://api.github.com/repos/${zugang.repository}${pfad}`, {
        method: methode,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${zugang.token}`,
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: inhalt === undefined ? undefined : JSON.stringify(inhalt),
        // GitHub erlaubt dem Browser, Antworten eine Minute aufzuheben. Ein veralteter Stand ließe das Hochladen scheitern.
        cache: 'no-store',
        signal: AbortSignal.timeout(FRIST_MS),
      })
    } catch (e) {
      throw new VerstaendlicherFehler('GitHub ist nicht erreichbar. Bist du online?', { cause: e })
    }
    if (!antwort.ok) throw new VerstaendlicherFehler(erklaere(antwort.status))
    return await antwort.json() as T
  }
}

function erklaere(status: number): string {
  switch (status) {
    case 401: return 'GitHub nimmt den Token nicht an. Vermutlich ist er abgelaufen. Bitte erstelle einen neuen und trage ihn in den Einstellungen ein.'
    case 403: return 'Der Token darf hier nicht schreiben. Er braucht bei „Contents“ die Berechtigung „Read and write“.'
    case 404: return 'Das Repository wurde nicht gefunden, oder der Token gilt nicht dafür.'
    case 409: return 'Das Repository ist noch leer. Lege auf GitHub zuerst eine README-Datei an.'
    default: return `GitHub meldet einen Fehler (${status}). Bitte versuche es später noch einmal.`
  }
}
