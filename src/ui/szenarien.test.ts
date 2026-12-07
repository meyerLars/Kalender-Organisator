import { describe, expect, it } from 'vitest'
import { analysiere } from '../engine/konflikte.ts'
import { ladeDemo } from '../engine/testhilfen.ts'
import { verschiebe } from '../engine/verschieben.ts'
import { SZENARIEN, szenarioMoeglich } from './szenarien.ts'

describe('Demo-Szenarien (Abnahme M4)', () => {
  const plan = ladeDemo()

  it('gibt es A–D und alle passen zu den Demo-Daten', () => {
    expect(SZENARIEN.map((s) => s.key)).toEqual(['A', 'B', 'C', 'D'])
    for (const s of SZENARIEN) expect(szenarioMoeglich(plan, s), s.key).toBe(true)
  })

  it('A und C liefern die erwarteten Konflikte, B den Konflikt an der Sitzung', () => {
    const lauf = (key: string) => {
      const s = SZENARIEN.find((x) => x.key === key)!
      if (s.art !== 'verschieben') throw new Error('falsche Art')
      return verschiebe(plan, s.id, s.neuerStart, '2027-02-01')
    }
    expect(lauf('A').konflikte).toEqual([])
    expect(lauf('B').konflikte.map((k) => k.typ)).toContain('FIX_VERLETZT')
    expect(lauf('C').konflikte.map((k) => k.typ)).toEqual(['ABWESENHEIT'])
    expect(analysiere(plan, '2027-02-01').konflikte).toEqual([]) // Ausgangslage unverändert
  })

  it('sind ohne passende Einträge nicht möglich', () => {
    expect(szenarioMoeglich({ ...plan, eintraege: [] }, SZENARIEN[0]!)).toBe(false)
  })
})
