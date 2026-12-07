import { describe, expect, it } from 'vitest'
import demoJson from '../../data/demo/demo-zyklus.json'
import { pruefePlan } from './schema.ts'

const demo = () => structuredClone(demoJson) as Record<string, unknown> & typeof demoJson

describe('pruefePlan', () => {
  it('akzeptiert die Demo-Daten', () => {
    const r = pruefePlan(demo())
    expect(r.ok ? [] : r.fehler).toEqual([])
  })

  it('behält unbekannte Felder', () => {
    const d = demo()
    ;(d as Record<string, unknown>).zukunft = { x: 1 }
    ;(d.eintraege[0] as Record<string, unknown>).farbeEigen = '#000000'
    const r = pruefePlan(d)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect((r.plan as unknown as Record<string, unknown>).zukunft).toEqual({ x: 1 })
    expect((r.plan.eintraege[0] as unknown as Record<string, unknown>).farbeEigen).toBe('#000000')
  })

  it('meldet Formatfehler mit Pfad auf Deutsch', () => {
    const d = demo()
    d.eintraege[2]!.start = '17.02.2027'
    d.schemaVersion = 2 as 1
    const r = pruefePlan(d)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.fehler).toContain('eintraege.2.start: Datum im Format JJJJ-MM-TT erwartet')
    expect(r.fehler.some((f) => f.startsWith('schemaVersion:'))).toBe(true)
  })

  it('meldet fehlende Verweise und Doppelte', () => {
    const d = demo()
    d.eintraege[0]!.gremiumId = 'XX'
    d.eintraege[1]!.beteiligte = ['ZZ']
    d.eintraege[2]!.id = d.eintraege[3]!.id
    const r = pruefePlan(d)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.fehler).toEqual(
      expect.arrayContaining([
        'Eintrag „JF-4“ ist doppelt vorhanden.',
        'Eintrag JF-1: Gremium „XX“ gibt es nicht.',
        'Eintrag JF-2: Person „ZZ“ gibt es nicht.',
      ]),
    )
  })

  it('lehnt Zyklen ab', () => {
    const d = demo()
    d.abhaengigkeiten.push({
      von: 'AR-8',
      nach: 'AR-1',
      mindestabstand: { wert: 1, einheit: 'arbeitstage' },
      quelle: 'vermutet',
    })
    const r = pruefePlan(d)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.fehler.join()).toMatch(/im Kreis/)
  })

  it('lehnt Nicht-Objekte ab', () => {
    expect(pruefePlan(null).ok).toBe(false)
    expect(pruefePlan('text').ok).toBe(false)
  })
})
