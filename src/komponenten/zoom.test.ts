import { expect, it } from 'vitest'
import { aufBild, GANZ, gezoomt, MAX_ZOOM, verschoben } from './zoom'

// Ein Querformat auf einem hochkanten Bildschirm: Es füllt die Breite und ist dabei 200 hoch.
const flaeche = { breite: 400, hoehe: 800 }
const bild = { breite: 2400, hoehe: 1200 }

it('lässt das ganze Bild in der Mitte stehen', () => {
  expect(verschoben(GANZ, 50, -50, flaeche, bild)).toEqual(GANZ)
})

it('hält beim Vergrößern die Stelle unter den Fingern fest', () => {
  const a = gezoomt(GANZ, 6, { x: 100, y: 40 }, flaeche, bild)
  // Vorher lag unter dem Finger die Stelle (100, 40), nachher muss sie wieder dort erscheinen.
  expect([100 * a.zoom + a.x, 40 * a.zoom + a.y]).toEqual([100, 40])
})

it('verschiebt nur bis zum Rand des Bildes', () => {
  const a = gezoomt(GANZ, 2, { x: 0, y: 0 }, flaeche, bild)
  // Doppelt so breit wie der Bildschirm: je Seite stehen 200 über. In der Höhe passt es noch ganz hinein.
  expect(verschoben(a, 999, 999, flaeche, bild)).toEqual({ zoom: 2, x: 200, y: 0 })
  expect(verschoben(a, -999, 0, flaeche, bild)).toEqual({ zoom: 2, x: -200, y: 0 })
})

it('bleibt zwischen ganzem Bild und größter Vergrößerung', () => {
  const nah = gezoomt(GANZ, 100, { x: 150, y: 0 }, flaeche, bild)
  expect(nah.zoom).toBe(MAX_ZOOM)
  expect(gezoomt(nah, 0.2, { x: -80, y: 30 }, flaeche, bild)).toEqual(GANZ)
})

it('findet die Stelle im Bild, auch vergrößert und verschoben', () => {
  expect(aufBild(GANZ, { x: 0, y: 0 }, flaeche, bild)).toEqual({ x: 0.5, y: 0.5 })
  expect(aufBild(GANZ, { x: -200, y: 100 }, flaeche, bild)).toEqual({ x: 0, y: 1 })
  // Außerhalb des Bildes zählt der Rand.
  expect(aufBild(GANZ, { x: 0, y: 300 }, flaeche, bild)).toEqual({ x: 0.5, y: 1 })
  const vorher = aufBild(GANZ, { x: 100, y: 40 }, flaeche, bild)
  const nachher = aufBild(gezoomt(GANZ, 6, { x: 100, y: 40 }, flaeche, bild), { x: 100, y: 40 }, flaeche, bild)
  expect([nachher.x, nachher.y]).toEqual([expect.closeTo(vorher.x), expect.closeTo(vorher.y)])
})
