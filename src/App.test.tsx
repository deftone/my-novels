import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App', () => {
  it('zeigt auf der Startseite den Namen der App', () => {
    expect(renderToStaticMarkup(<App />)).toContain('<h1>MyNovels</h1>')
  })
})
