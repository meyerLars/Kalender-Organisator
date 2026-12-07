import { describe, expect, it } from 'vitest'
import { fuegeAbhaengigkeitHinzu, findeZyklus, nachfolger, topologischeReihenfolge, vorgaenger } from './graph.ts'
import type { Abhaengigkeit } from './typen.ts'
import { ladeDemo } from './testhilfen.ts'

const abh = (von: string, nach: string): Abhaengigkeit => ({
  von,
  nach,
  mindestabstand: { wert: 1, einheit: 'arbeitstage' },
  quelle: 'vermutet',
})

describe('Abnahme M1: Zyklen', () => {
  it('lehnt die Abhängigkeit AR-8 → AR-1 als Zyklus ab', () => {
    const plan = ladeDemo()
    const ergebnis = fuegeAbhaengigkeitHinzu(plan, abh('AR-8', 'AR-1'))
    expect(ergebnis.ok).toBe(false)
    if (ergebnis.ok) return
    expect(ergebnis.fehler).toContain('Zyklus')
    expect(ergebnis.fehler).toContain('AR-1 → AR-4 → AR-8 → AR-1')
    expect(plan.abhaengigkeiten).toHaveLength(30) // Eingabe unverändert
  })
})

describe('Graph', () => {
  it('liefert Vorgänger und Nachfolger', () => {
    const plan = ladeDemo()
    expect(vorgaenger(plan, 'AR-8').map((a) => a.von).sort()).toEqual(['AR-4', 'AR-7', 'PA-9', 'PR-8'])
    expect(nachfolger(plan, 'PF-3').map((a) => a.nach)).toEqual(['PR-8'])
  })

  it('sortiert topologisch', () => {
    const plan = ladeDemo()
    const reihenfolge = topologischeReihenfolge(plan)
    expect(reihenfolge).toHaveLength(32)
    const pos = new Map(reihenfolge.map((id, i) => [id, i]))
    for (const a of plan.abhaengigkeiten) expect(pos.get(a.von)!).toBeLessThan(pos.get(a.nach)!)
  })

  it('findet keinen Zyklus in den Demo-Daten', () => {
    expect(findeZyklus(ladeDemo())).toBeNull()
  })

  it('fügt gültige Abhängigkeiten hinzu, ohne das Original zu ändern', () => {
    const plan = ladeDemo()
    const ergebnis = fuegeAbhaengigkeitHinzu(plan, abh('JF-4', 'AR-8'))
    expect(ergebnis.ok).toBe(true)
    if (!ergebnis.ok) return
    expect(ergebnis.plan.abhaengigkeiten).toHaveLength(31)
    expect(plan.abhaengigkeiten).toHaveLength(30)
  })

  it('lehnt Selbstbezug, Doppelte und unbekannte Einträge ab', () => {
    const plan = ladeDemo()
    const fehler = (a: Abhaengigkeit) => {
      const e = fuegeAbhaengigkeitHinzu(plan, a)
      return e.ok ? '' : e.fehler
    }
    expect(fehler(abh('AR-1', 'AR-1'))).toMatch(/sich selbst/)
    expect(fehler(abh('AR-1', 'AR-4'))).toMatch(/gibt es schon/)
    expect(fehler(abh('XX-1', 'AR-4'))).toMatch(/XX-1/)
  })
})
