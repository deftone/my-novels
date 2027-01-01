import { expect, it } from 'vitest'
import { strichpfad } from './strichpfad'

const bild = { breite: 2000, hoehe: 1000 }

it('macht aus Punkten einen Pfad in der Größe des Bildes', () => {
  expect(strichpfad([], bild)).toBe('')
  expect(strichpfad([5000, 5000], bild)).toBe('M1000,500 l0.1 0')
  expect(strichpfad([0, 0, 10000, 10000], bild)).toBe('M0,0 L2000,1000')
  expect(strichpfad([0, 0, 1000, 0, 1000, 1000], bild)).toBe('M0,0 Q200,0 200,50 L200,100')
})
