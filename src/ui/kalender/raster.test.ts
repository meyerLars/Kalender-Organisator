import { describe, expect, it } from 'vitest'
import { ladeDemo } from '../../engine/testhilfen.ts'
import { eintraegeAm, kalenderwoche, monatsRaster, monatVersetzt, montagDerWoche, schritt, titel, wochenTage } from './raster.ts'

describe('Kalender-Raster', () => {
  it('findet den Montag und die Kalenderwoche', () => {
    expect(montagDerWoche('2026-12-07')).toBe('2026-12-07')
    expect(montagDerWoche('2026-12-13')).toBe('2026-12-07')
    expect(kalenderwoche('2026-12-07')).toBe(50)
    expect(kalenderwoche('2027-01-01')).toBe(53) // Freitag, gehört zur KW 53/2026
    expect(kalenderwoche('2027-01-04')).toBe(1)
  })

  it('baut das Monatsraster Mo–So mit Randtagen', () => {
    const r = monatsRaster('2026-12-15')
    expect(r).toHaveLength(5)
    expect(r[0]![0]).toBe('2026-11-30')
    expect(r.at(-1)!.at(-1)).toBe('2027-01-03')
    expect(monatsRaster('2027-02-10')).toHaveLength(4) // Februar 2027 beginnt montags
  })

  it('blättert Monate, Wochen und Tage', () => {
    expect(monatVersetzt('2027-01-31', 1)).toBe('2027-02-28')
    expect(monatVersetzt('2027-01-15', -1)).toBe('2026-12-15')
    expect(schritt('woche', '2026-12-07', 1)).toBe('2026-12-14')
    expect(schritt('tag', '2026-12-07', -1)).toBe('2026-12-06')
    expect(wochenTage('2026-12-09')).toHaveLength(7)
  })

  it('beschriftet die Ansichten', () => {
    expect(titel('monat', '2026-12-07')).toBe('Dezember 2026')
    expect(titel('woche', '2026-12-09')).toBe('KW 50 · 07.12.–13.12.2026')
    expect(titel('tag', '2026-12-07')).toBe('Montag, 07.12.2026')
  })

  it('zeigt Zeiträume an jedem Tag, Sitzungen zuerst', () => {
    const plan = ladeDemo()
    expect(eintraegeAm(plan.eintraege, '2027-02-17').map((e) => e.id)).toEqual(['AR-2', 'JF-3', 'PR-1'])
    expect(eintraegeAm(plan.eintraege, '2027-03-01').map((e) => e.id)[0]).toBe('PA-9')
  })
})
