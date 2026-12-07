import { describe, expect, it } from 'vitest'
import { ladeDemo } from '../../engine/testhilfen.ts'
import { berechneLayout, TAG, xVon } from './layout.ts'

describe('Zeitstrahl-Layout (Abnahme M3: 5 Gremien und die Abwesenheit)', () => {
  const plan = ladeDemo()
  const l = berechneLayout(plan, 'gremium')

  it('hat eine Spur für Abwesenheiten und je eine für die 5 Gremien', () => {
    expect(l.spuren.map((s) => s.key)).toEqual(['abwesenheiten', 'JF', 'PA', 'PR', 'PF', 'AR'])
    expect(l.abwesenheiten.map((a) => a.label)).toEqual(['RF · Urlaub'])
  })

  it('zeigt alle 32 Einträge, Sitzungen als Raute, Zeiträume als Balken', () => {
    expect(l.elemente).toHaveLength(32)
    expect(l.elemente.find((e) => e.id === 'AR-8')!.form).toBe('raute')
    expect(l.elemente.find((e) => e.id === 'AR-2')!.form).toBe('balken')
    expect(l.elemente.find((e) => e.id === 'AR-2')!.breite).toBe(5 * TAG - 4)
  })

  it('legt Elemente einer Spur nicht übereinander', () => {
    for (const s of l.spuren) {
      const inSpur = l.elemente.filter((e) => e.y > s.y && e.y < s.y + s.hoehe).sort((a, b) => a.x - b.x)
      for (let i = 1; i < inSpur.length; i++) {
        const a = inSpur[i - 1]!
        const b = inSpur[i]!
        if (a.y === b.y) expect(b.x, `${a.id}/${b.id}`).toBeGreaterThanOrEqual(a.x + a.breite)
      }
    }
  })

  it('reicht vom ersten bis zum letzten Datum mit etwas Rand', () => {
    expect(l.von).toBe('2027-02-01')
    expect(l.bis).toBe('2027-03-29')
    expect(xVon(l, '2027-02-04')).toBe(3 * TAG)
  })

  it('zeigt im Modus „eintrag“ eine Zeile je Eintrag', () => {
    const e = berechneLayout(plan, 'eintrag')
    expect(e.spuren.filter((s) => s.key !== 'abwesenheiten')).toHaveLength(32)
  })
})
