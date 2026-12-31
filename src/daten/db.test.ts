import { expect, it } from 'vitest'
import { db, NUR_AUF_DIESEM_GERAET } from './db'

it('behält trotz Abgleich den Namen der Datenbank', () => {
  expect(db.name).toBe('my-novels')
  expect(db.cloud.options?.nameSuffix).toBe(false)
})

it('gleicht keine Tabelle mit lesbarem Inhalt ab', () => {
  for (const tabelle of ['testliste', 'geraeteschluessel']) {
    expect(NUR_AUF_DIESEM_GERAET).toContain(tabelle)
    expect(db.cloud.schema?.[tabelle]?.markedForSync).toBe(false)
  }
  // Wer hier etwas ergänzt, muss sicher sein, dass die Tabelle nur Verschlüsseltes enthält.
  const abgeglichen = db.tables.map((t) => t.name).filter((n) => db.cloud.schema?.[n]?.markedForSync && !['members', 'roles', 'realms'].includes(n))
  expect(abgeglichen.sort()).toEqual(['bilder', 'inhalte', 'schluesselpakete'])
})
