import { expect, it } from 'vitest'
import { db, NUR_AUF_DIESEM_GERAET } from './db'

it('behält trotz Abgleich den Namen der Datenbank', () => {
  expect(db.name).toBe('my-novels')
  expect(db.cloud.options?.nameSuffix).toBe(false)
})

it('gleicht keine Tabelle mit lesbarem Inhalt ab', () => {
  expect(NUR_AUF_DIESEM_GERAET).toContain('testliste')
  expect(db.cloud.schema?.testliste?.markedForSync).toBe(false)
})
