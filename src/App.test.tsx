import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { expect, it } from 'vitest'
import { App } from './App'

const zeige = (adresse: string) => renderToStaticMarkup(<MemoryRouter initialEntries={[adresse]}><App /></MemoryRouter>)

it('zeigt auf der Startseite den Namen der App', () => {
  expect(zeige('/')).toContain('<h1>MyNovels</h1>')
})

it('zeigt das Konto auf der Einstellungsseite', () => {
  expect(zeige('/einstellungen')).toContain('<h2>Konto</h2>')
})
