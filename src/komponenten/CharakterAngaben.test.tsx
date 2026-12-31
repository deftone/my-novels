import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { Feldwert } from '../daten/charaktere'
import { CharakterAngaben } from './CharakterAngaben'

const zeige = (werte: Record<string, Feldwert>) => renderToStaticMarkup(<CharakterAngaben werte={werte} />)

it('zeigt nichts, wenn nichts oder nur Geleertes da ist', () => {
  expect(zeige({})).toBe('')
  expect(zeige({ 'kopf.alter': '  ', 'koerper.stil': null, 'glauben.magie': null, 'geist.nett-gemein': null, 'faehigkeiten.frei1.text': null })).toBe('')
})

it('zeigt nur ausgefüllte Felder und nur deren Abschnitte', () => {
  const html = zeige({ 'kopf.alter': 'etwa 300', 'koerper.stil': 4, 'glauben.magie': true })
  for (const da of ['etwa 300', 'Stil', '4 von 5', 'Körper', 'Glauben', 'Magie']) expect(html).toContain(da)
  for (const weg of ['Stärke', 'Spitzname', 'Geist', 'Schicksal', 'Vergangenheit']) expect(html).not.toContain(weg)
})

it('zeigt ein Herz auch ganz links und bewusst in der Mitte', () => {
  const html = zeige({ 'geist.nett-gemein': 0, 'geist.mutig-feige': 50 })
  expect(html).toContain('left:0%')
  expect(html).toContain('left:50%')
  expect(html).not.toContain('Pazifist')
})

it('zeigt bei eigenen Fähigkeiten den eigenen Text', () => {
  expect(zeige({ 'faehigkeiten.frei1': true, 'faehigkeiten.frei1.text': 'Wiehern' })).toContain('<li>Wiehern</li>')
  expect(zeige({ 'faehigkeiten.frei1.text': 'Wiehern' })).toContain('<li>Wiehern</li>')
  expect(zeige({ 'prioritaeten.anderes': true })).toContain('<li>Anderes</li>')
})
