import { describe, expect, it } from 'vitest'
import {
  addTage,
  ausTag,
  formatiereDatum,
  istIsoDatum,
  maxDatum,
  minDatum,
  tageImBereich,
  tageZwischen,
  wochentag,
  zuTag,
} from './datum.ts'

describe('istIsoDatum', () => {
  it('akzeptiert gültige Daten', () => {
    expect(istIsoDatum('2027-02-28')).toBe(true)
    expect(istIsoDatum('2028-02-29')).toBe(true)
  })
  it('lehnt ungültige Formate und Daten ab', () => {
    for (const s of ['2027-2-28', '27-02-28', '2027-02-29', '2027-13-01', '2027-04-31', '', '2027-02-28T00:00'])
      expect(istIsoDatum(s), s).toBe(false)
  })
})

describe('Tagesrechnung in UTC', () => {
  it('rechnet hin und zurück', () => {
    expect(ausTag(zuTag('2027-03-25'))).toBe('2027-03-25')
    expect(zuTag('1970-01-01')).toBe(0)
  })
  it('addiert über Monats-, Jahres- und Schaltjahresgrenzen', () => {
    expect(addTage('2027-02-28', 1)).toBe('2027-03-01')
    expect(addTage('2028-02-28', 1)).toBe('2028-02-29')
    expect(addTage('2026-12-31', 1)).toBe('2027-01-01')
    expect(addTage('2027-03-25', -14)).toBe('2027-03-11')
  })
  it('ist unabhängig von der Sommerzeit', () => {
    // Umstellung in Deutschland am 28.03.2027
    expect(addTage('2027-03-27', 2)).toBe('2027-03-29')
    expect(tageZwischen('2027-03-27', '2027-03-29')).toBe(2)
  })
  it('kennt Wochentage (0 = Sonntag)', () => {
    expect(wochentag('2027-03-25')).toBe(4)
    expect(wochentag('2027-03-28')).toBe(0)
  })
  it('vergleicht und zählt', () => {
    expect(tageZwischen('2027-03-10', '2027-03-25')).toBe(15)
    expect(maxDatum('2027-01-02', '2026-12-31')).toBe('2027-01-02')
    expect(minDatum('2027-01-02', '2026-12-31')).toBe('2026-12-31')
    expect(tageImBereich('2027-02-27', '2027-03-02')).toEqual([
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
      '2027-03-02',
    ])
  })
  it('formatiert deutsch', () => {
    expect(formatiereDatum('2027-03-05')).toBe('05.03.2027')
  })
})
