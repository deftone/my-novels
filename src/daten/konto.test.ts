import { describe, expect, it } from 'vitest'
import { bereinigeEingabe, kontotext, meldungstext, standtext } from './konto'

it('macht aus jeder Schreibweise dieselbe Adresse und denselben Code', () => {
  expect(bereinigeEingabe('email', ' Beispiel@Example.org ')).toBe('beispiel@example.org')
  expect(bereinigeEingabe('otp', ' ab12 cd34')).toBe('AB12CD34')
})

describe('Texte zum Konto', () => {
  it('nennt beim Code die Mailadresse und warnt vor dem Link', () => {
    const text = meldungstext({ type: 'info', messageCode: 'OTP_SENT', message: '', messageParams: { email: 'beispiel@example.org' } })
    expect(text).toContain('beispiel@example.org')
    expect(text).toContain('Link')
  })

  it('erklärt eine nicht freigeschaltete Adresse', () => {
    for (const messageCode of ['USER_NOT_ACCEPTED', 'USER_NOT_REGISTERED'] as const) {
      expect(meldungstext({ type: 'error', messageCode, message: 'x', messageParams: {} })).toContain('nicht freigeschaltet')
    }
  })

  it('zeigt Testzeit und abgelaufene Konten, aber nichts bei festen Plätzen', () => {
    expect(kontotext({ license: { type: 'eval', status: 'ok', evalDaysLeft: 29 } })).toBe('Testkonto, noch 29 aktive Tage')
    expect(kontotext({ license: { type: 'eval', status: 'expired' } })).toContain('abgelaufen')
    expect(kontotext({ license: { type: 'prod', status: 'ok' } })).toBeUndefined()
  })

  it('beschreibt den Stand der Verbindung', () => {
    expect(standtext({ phase: 'in-sync', status: 'connected' })).toBe('Verbunden')
    expect(standtext({ phase: 'offline', status: 'offline' })).toBe('Offline')
    expect(standtext({ phase: 'error', status: 'error' })).toContain('Keine Verbindung')
  })
})
