import { describe, expect, it } from 'vitest'
import { berechneFenster, istFest } from './fenster.ts'
import { ladeDemo, tiefEinfrieren } from './testhilfen.ts'

describe('Abnahme M1: Fenster', () => {
  it('spätester Start von AR-7 = 11.03.2027 (14 Kalendertage vor AR-8)', () => {
    expect(berechneFenster(ladeDemo()).get('AR-7')!.spaetest).toBe('2027-03-11')
  })
})

describe('berechneFenster', () => {
  const plan = ladeDemo()
  const fenster = berechneFenster(plan)
  const f = (id: string) => fenster.get(id)!

  it('gibt festen Einträgen das eigene Datum als Fenster', () => {
    expect(f('AR-8')).toEqual({ fruehest: '2027-03-25', spaetest: '2027-03-25', puffer: 0, fest: true })
  })

  it('behandelt Slot-Einträge ohne gepflegte Serie als fest (E9)', () => {
    expect(f('AR-5').fest).toBe(true)
    const gepflegt = { ...plan, slotSerien: plan.slotSerien.map((s) => ({ ...s, gepflegt: true })) }
    const e = gepflegt.eintraege.find((x) => x.id === 'AR-5')!
    expect(istFest(gepflegt, e)).toBe(false)
    // dann rechnet AR-5 rückwärts von AR-8: AR-7 11.03 → AR-6 10.03 → AR-5 09.03
    expect(berechneFenster(gepflegt).get('AR-5')!.spaetest).toBe('2027-03-09')
  })

  it('rechnet frühest aus dem aktuellen Datum der Vorgänger', () => {
    expect(f('AR-6').fruehest).toBe('2027-03-02') // AR-5 am 01.03. + 1 Arbeitstag
    expect(f('AR-7').fruehest).toBe('2027-03-05') // AR-6 am 04.03. + 1 Arbeitstag
    expect(f('AR-2').fruehest).toBeNull() // keine Vorgänger
  })

  it('rechnet spätest über Ketten, Zeiträume und Kalendertage', () => {
    expect(f('AR-6').spaetest).toBe('2027-03-10')
    // PA-1 (2 Tage) → PA-2 → PA-4 → PA-5 (fester Slot 10.02.): PA-4 ≤ 10.02., PA-2 ≤ 09.02., PA-1 endet ≤ 08.02.
    expect(f('PA-4').spaetest).toBe('2027-02-10')
    expect(f('PA-2').spaetest).toBe('2027-02-09')
    expect(f('PA-1').spaetest).toBe('2027-02-05')
    // PR-5 → PR-8 (16.03.) mit 14 Kalendertagen: spätestens 02.03.
    expect(f('PR-5').spaetest).toBe('2027-03-02')
  })

  it('berechnet Puffer in Arbeitstagen', () => {
    expect(f('AR-7').puffer).toBe(1)
    expect(f('AR-6').puffer).toBe(4)
    expect(f('PA-4').puffer).toBe(1)
  })

  it('hat in den Demo-Daten keinen negativen Puffer', () => {
    for (const [id, x] of fenster) if (x.puffer !== null) expect(x.puffer, id).toBeGreaterThanOrEqual(0)
  })

  it('verändert den Plan nicht', () => {
    expect(() => berechneFenster(tiefEinfrieren(ladeDemo()))).not.toThrow()
  })
})
