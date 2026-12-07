import { describe, expect, it } from 'vitest'
import { feiertage, osterSonntag } from './feiertage.ts'

describe('osterSonntag', () => {
  it.each([
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
    [2028, '2028-04-16'],
    [2038, '2038-04-25'],
  ])('%i → %s', (jahr, datum) => {
    expect(osterSonntag(jahr)).toBe(datum)
  })
})

describe('feiertage', () => {
  it('kennt alle Feiertage in NRW 2027', () => {
    expect([...feiertage(2027, 'NW').keys()].sort()).toEqual([
      '2027-01-01',
      '2027-03-26',
      '2027-03-29',
      '2027-05-01',
      '2027-05-06',
      '2027-05-17',
      '2027-05-27',
      '2027-10-03',
      '2027-11-01',
      '2027-12-25',
      '2027-12-26',
    ])
    expect(feiertage(2027, 'NW').get('2027-03-26')).toBe('Karfreitag')
  })

  it('unterscheidet Bundesländer', () => {
    expect(feiertage(2027, 'BY').has('2027-01-06')).toBe(true)
    expect(feiertage(2027, 'NW').has('2027-01-06')).toBe(false)
    expect(feiertage(2027, 'NI').has('2027-10-31')).toBe(true)
    expect(feiertage(2027, 'BE').has('2027-03-08')).toBe(true)
    expect(feiertage(2027, 'SN').has('2027-11-17')).toBe(true) // Buß- und Bettag
  })

  it('kennt nur bundesweite Feiertage bei unbekanntem Bundesland', () => {
    expect(feiertage(2027, 'XX').size).toBe(9)
  })
})
