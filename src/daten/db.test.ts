import { expect, it } from 'vitest'
import { db, NUR_AUF_DIESEM_GERAET } from './db'

it('behält trotz Abgleich den Namen der Datenbank', () => {
  expect(db.name).toBe('my-novels')
  expect(db.cloud.options?.nameSuffix).toBe(false)
})

it('gleicht keine Tabelle mit lesbarem Inhalt ab', () => {
  expect(NUR_AUF_DIESEM_GERAET).toContain('geraeteschluessel')
  expect(db.cloud.schema?.geraeteschluessel?.markedForSync).toBe(false)
  // Wer hier etwas ergänzt, muss sicher sein, dass die Tabelle nur Verschlüsseltes enthält.
  const abgeglichen = db.tables.map((t) => t.name).filter((n) => db.cloud.schema?.[n]?.markedForSync && !['members', 'roles', 'realms'].includes(n))
  expect(abgeglichen.sort()).toEqual(['bilder', 'inhalte', 'schluesselpakete'])
})
