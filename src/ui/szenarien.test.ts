import { describe, expect, it } from 'vitest'
import { analysiere } from '../engine/konflikte.ts'
import { ladeDemo } from '../engine/testhilfen.ts'
import { verschiebe } from '../engine/verschieben.ts'
import { planAbHeute } from '../engine/zeitversatz.ts'
import { demoVersatz, SZENARIEN, szenarioMoeglich, szenarioStart } from './szenarien.ts'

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

describe('Demo-Szenarien auf der Demo ab heute (07.12.2026)', () => {
  const heute = '2026-12-07'
  const plan = planAbHeute(ladeDemo(), '2027-02-01', heute).plan
  const lauf = (key: string) => {
    const s = SZENARIEN.find((x) => x.key === key)!
    if (s.art !== 'verschieben') throw new Error('falsche Art')
    return verschiebe(plan, s.id, szenarioStart(plan, s), heute)
  }

  it('erkennt den Versatz von 8 Wochen', () => {
    expect(demoVersatz(plan)).toBe(-56)
  })

  it('zeigen dieselben Effekte wie mit den Originaldaten', () => {
    const a = lauf('A')
    expect(a.konflikte).toEqual([])
    expect(a.aenderungen.map((x) => [x.id, x.neu])).toEqual([
      ['AR-5', '2027-01-11'],
      ['AR-6', '2027-01-12'],
    ])
    expect(lauf('B').konflikte.map((k) => k.typ)).toContain('FIX_VERLETZT')
    expect(lauf('C').konflikte.map((k) => k.typ)).toEqual(['ABWESENHEIT'])
  })
})

