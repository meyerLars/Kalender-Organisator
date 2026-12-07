import { describe, expect, it } from 'vitest'
import { addArbeitstage, erstelleKalender } from './kalender.ts'

const nrw = erstelleKalender({ arbeitstage: [1, 2, 3, 4, 5], bundesland: 'NW', feiertageBeruecksichtigen: true })

describe('Abnahme M1: Arbeitstage', () => {
  it('addArbeitstage("2027-03-25", 1) = "2027-03-30" (Karfreitag und Ostermontag NRW)', () => {
    expect(addArbeitstage('2027-03-25', 1)).toBe('2027-03-30')
  })
})

describe('Kalender', () => {
  it('erkennt Arbeitstage, Wochenenden und Feiertage', () => {
    expect(nrw.istArbeitstag('2027-03-25')).toBe(true)
    expect(nrw.istArbeitstag('2027-03-26')).toBe(false) // Karfreitag
    expect(nrw.istArbeitstag('2027-03-27')).toBe(false) // Samstag
    expect(nrw.feiertag('2027-03-29')).toBe('Ostermontag')
    expect(nrw.feiertag('2027-03-25')).toBeNull()
  })

  it('ignoriert Feiertage, wenn abgeschaltet', () => {
    const ohne = erstelleKalender({ arbeitstage: [1, 2, 3, 4, 5], bundesland: 'NW', feiertageBeruecksichtigen: false })
    expect(ohne.istArbeitstag('2027-03-26')).toBe(true)
    expect(ohne.addArbeitstage('2027-03-25', 1)).toBe('2027-03-26')
  })

  it('addiert und subtrahiert Arbeitstage', () => {
    expect(nrw.addArbeitstage('2027-03-25', 0)).toBe('2027-03-25')
    expect(nrw.addArbeitstage('2027-03-05', 1)).toBe('2027-03-08') // Fr → Mo
    expect(nrw.addArbeitstage('2027-03-30', -1)).toBe('2027-03-25')
    expect(nrw.addArbeitstage('2027-03-08', -5)).toBe('2027-03-01')
    // vom Wochenende aus: der erste Schritt landet auf dem nächsten Arbeitstag
    expect(nrw.addArbeitstage('2027-03-06', 1)).toBe('2027-03-08')
  })

  it('rundet auf Arbeitstage', () => {
    expect(nrw.naechsterArbeitstag('2027-03-26')).toBe('2027-03-30')
    expect(nrw.naechsterArbeitstag('2027-03-25')).toBe('2027-03-25')
    expect(nrw.vorherigerArbeitstag('2027-03-29')).toBe('2027-03-25')
  })

  it('zählt Arbeitstage zwischen zwei Daten', () => {
    expect(nrw.arbeitstageZwischen('2027-03-25', '2027-03-30')).toBe(1)
    expect(nrw.arbeitstageZwischen('2027-03-01', '2027-03-08')).toBe(5)
    expect(nrw.arbeitstageZwischen('2027-03-08', '2027-03-01')).toBe(-5)
    expect(nrw.arbeitstageZwischen('2027-03-10', '2027-03-10')).toBe(0)
    // Umkehrung von addArbeitstage
    for (const n of [-7, -1, 0, 1, 3, 12]) {
      expect(nrw.arbeitstageZwischen('2027-03-10', nrw.addArbeitstage('2027-03-10', n))).toBe(n)
    }
  })

  it('listet die Arbeitstage in einem Zeitraum', () => {
    expect(nrw.arbeitstageImBereich('2027-03-24', '2027-03-31')).toEqual([
      '2027-03-24',
      '2027-03-25',
      '2027-03-30',
      '2027-03-31',
    ])
  })
})
