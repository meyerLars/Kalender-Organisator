import { describe, expect, it } from 'vitest'
import { addTage } from './datum.ts'
import { analysiere } from './konflikte.ts'
import { ladeDemo, tiefEinfrieren } from './testhilfen.ts'
import { aufArbeitstageRunden, planAbHeute, verschiebePlan } from './zeitversatz.ts'

const DEMO_STICHTAG = '2027-02-01'

describe('verschiebePlan', () => {
  it('verschiebt Einträge, Abwesenheiten und Slot-Termine, ohne das Original zu ändern', () => {
    const plan = tiefEinfrieren(ladeDemo())
    const p = verschiebePlan(plan, -56)
    const ar2 = p.eintraege.find((e) => e.id === 'AR-2')!
    expect([ar2.start, ar2.ende]).toEqual(['2026-12-21', '2026-12-25'])
    expect(p.abwesenheiten[0]).toMatchObject({ von: '2026-12-28', bis: '2027-01-08' })
    expect(p.slotSerien[0]!.termineBekannt).toEqual(['2026-12-16', '2026-12-23', '2027-01-04'])
  })
})

describe('planAbHeute', () => {
  it('legt den Stichtag der Demo auf heute (07.12.2026 = 8 Wochen früher)', () => {
    const r = planAbHeute(ladeDemo(), DEMO_STICHTAG, '2026-12-07')
    expect(r.tage).toBe(-56)
    expect(r.plan.eintraege.find((e) => e.id === 'AR-8')!.start).toBe('2027-01-28')
  })

  it('rundet Feiertage über Weihnachten/Neujahr weg und hat danach 0 Konflikte', () => {
    const r = planAbHeute(ladeDemo(), DEMO_STICHTAG, '2026-12-07')
    expect(r.anpassungen.map((a) => `${a.id}.${a.feld}: ${a.alt} → ${a.neu}`)).toEqual([
      'PF-1.start: 2027-01-01 → 2026-12-31',
      'AR-2.ende: 2026-12-25 → 2026-12-24',
      'PR-3.start: 2026-12-25 → 2026-12-28',
    ])
    expect(analysiere(r.plan, '2026-12-07').konflikte).toEqual([])
  })

  it('liefert für jede Woche des nächsten Jahres einen gültigen Plan ohne Einträge auf Nicht-Arbeitstagen', () => {
    for (let w = 0; w < 52; w++) {
      const heute = addTage('2026-12-07', w * 7)
      const r = planAbHeute(ladeDemo(), DEMO_STICHTAG, heute)
      const typen = analysiere(r.plan, heute).konflikte.map((k) => k.typ)
      expect(typen, heute).not.toContain('KEIN_ARBEITSTAG')
    }
  })

  it('rundet nichts, wenn alles auf Arbeitstagen liegt', () => {
    expect(aufArbeitstageRunden(ladeDemo(), DEMO_STICHTAG).anpassungen).toEqual([])
  })
})
