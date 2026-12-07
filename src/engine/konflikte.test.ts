import { describe, expect, it } from 'vitest'
import { analysiere } from './konflikte.ts'
import { ladeDemo, tiefEinfrieren } from './testhilfen.ts'
import type { Plan } from './typen.ts'

const HEUTE = '2027-02-01'

/** Kopie des Plans mit geänderten Feldern eines Eintrags */
function mit(plan: Plan, id: string, aenderung: Partial<Plan['eintraege'][number]>): Plan {
  return { ...plan, eintraege: plan.eintraege.map((e) => (e.id === id ? { ...e, ...aenderung } : e)) }
}

describe('Abnahme M1: Demo-Daten', () => {
  const { konflikte, warnungen } = analysiere(ladeDemo(), HEUTE)

  it('hat 0 Konflikte', () => {
    expect(konflikte).toEqual([])
  })

  it('warnt UEBERLAST_TAG an 10.02., 17.02., 18.02., 23.02. und 01.03.2027; 01.03. rot (5 Einträge)', () => {
    const tag = warnungen.filter((w) => w.typ === 'UEBERLAST_TAG')
    expect(Object.fromEntries(tag.map((w) => [w.datum, w.ampel]))).toEqual({
      '2027-02-10': 'gelb',
      '2027-02-17': 'gelb',
      '2027-02-18': 'gelb',
      '2027-02-23': 'gelb',
      '2027-03-01': 'rot',
    })
    expect(tag.find((w) => w.datum === '2027-03-01')!.anzahl).toBe(5)
  })

  it('warnt UEBERLAST_PERSON für RF am 18.02.2027 (4 Einträge)', () => {
    const person = warnungen.filter((w) => w.typ === 'UEBERLAST_PERSON')
    expect(person.map((w) => [w.personId, w.datum, w.anzahl])).toEqual([['RF', '2027-02-18', 4]])
    expect(person[0]!.text).toBe('RF hat am 18.02.2027 4 Einträge (höchstens 2): PA-7, PR-2, AR-2, AR-3.')
  })

  it('meldet keine Slot-Warnungen, weil alle Slots auf bekannten Terminen liegen', () => {
    expect(warnungen.filter((w) => w.typ === 'SLOT')).toEqual([])
  })

  it('verändert den Plan nicht', () => {
    expect(() => analysiere(tiefEinfrieren(ladeDemo()), HEUTE)).not.toThrow()
  })
})

describe('Konflikte', () => {
  const demo = ladeDemo()
  const typen = (plan: Plan) => analysiere(plan, HEUTE).konflikte.map((k) => k.typ)

  it('ABHAENGIGKEIT, wenn ein beweglicher Nachfolger zu früh liegt', () => {
    const { konflikte } = analysiere(mit(demo, 'AR-6', { start: '2027-03-10' }), HEUTE)
    expect(konflikte).toHaveLength(1)
    expect(konflikte[0]).toMatchObject({ typ: 'ABHAENGIGKEIT', eintragIds: ['AR-6', 'AR-7'] })
    expect(konflikte[0]!.text).toBe(
      'AR-7 „Versand Unterlagen an Aufsichtsrat“ liegt am 10.03.2027, darf aber frühestens am 11.03.2027 starten (1 Arbeitstag nach AR-6 am 10.03.2027).',
    )
  })

  it('FIX_VERLETZT, wenn eine feste Sitzung sich bewegen müsste', () => {
    const { konflikte } = analysiere(mit(demo, 'AR-7', { start: '2027-03-15' }), HEUTE)
    expect(konflikte).toHaveLength(1)
    expect(konflikte[0]).toMatchObject({ typ: 'FIX_VERLETZT', eintragIds: ['AR-7', 'AR-8'] })
    // 15.03. + 14 Kalendertage = 29.03. (Ostermontag) → nächster Arbeitstag 30.03.
    expect(konflikte[0]!.text).toContain('müsste aber frühestens am 30.03.2027 liegen (14 Kalendertage nach AR-7 am 15.03.2027)')
  })

  it('ABWESENHEIT, wenn eine Beteiligte im Urlaub ist', () => {
    const { konflikte } = analysiere(mit(demo, 'AR-3', { start: '2027-02-22' }), HEUTE)
    const k = konflikte.filter((x) => x.typ === 'ABWESENHEIT')
    expect(k).toHaveLength(1)
    expect(k[0]).toMatchObject({ personId: 'RF', eintragIds: ['AR-3'] })
    expect(k[0]!.text).toBe('RF ist am 22.02.2027 abwesend (Urlaub), aber an AR-3 „Final-Check Unterlage“ beteiligt.')
  })

  it('KEIN_ARBEITSTAG für Wochenende und Feiertag, mit Namen des Feiertags', () => {
    const plan = mit(mit(demo, 'PA-1', { start: '2027-02-06', ende: '2027-02-08' }), 'AR-8', { start: '2027-03-26' })
    const k = analysiere(plan, HEUTE).konflikte.filter((x) => x.typ === 'KEIN_ARBEITSTAG')
    expect(k.map((x) => x.text)).toEqual([
      'PA-1 „Ausarbeitung Zielvorlage“: Start am 06.02.2027 ist kein Arbeitstag.',
      'AR-8 „Aufsichtsratssitzung“: Start am 26.03.2027 ist ein Feiertag (Karfreitag).',
    ])
  })

  it('jeder Konflikt hat Typ, Einträge und Klartext', () => {
    const plan = mit(mit(demo, 'AR-7', { start: '2027-03-15' }), 'AR-3', { start: '2027-02-22' })
    expect(typen(plan).sort()).toEqual(['ABWESENHEIT', 'FIX_VERLETZT'])
    for (const k of analysiere(plan, HEUTE).konflikte) {
      expect(k.eintragIds.length).toBeGreaterThan(0)
      expect(k.text.length).toBeGreaterThan(20)
    }
  })
})

describe('Warnungen', () => {
  const demo = ladeDemo()

  it('SLOT, wenn ein Slot-Eintrag nicht auf einem Serientermin liegt', () => {
    const w = analysiere(mit(demo, 'AR-5', { start: '2027-03-08' }), HEUTE).warnungen.filter((x) => x.typ === 'SLOT')
    expect(w.map((x) => x.eintragIds)).toEqual([['AR-5']])
    expect(w[0]!.text).toContain('kein bekannter Termin der GF-Sitzung (bekannt: 10.02.2027, 17.02.2027, 01.03.2027)')
  })

  it('PUFFER_KNAPP unter dem Mindestpuffer, nicht für feste Einträge', () => {
    const w = analysiere(demo, HEUTE).warnungen.filter((x) => x.typ === 'PUFFER_KNAPP')
    const ids = w.map((x) => x.eintragIds[0])
    expect(ids).toContain('AR-7') // 1 Arbeitstag bis 11.03.
    expect(ids).not.toContain('AR-6') // 4 Arbeitstage
    expect(ids).not.toContain('AR-8') // fest
  })

  it('keine Warnungen für Tage vor heute und erledigte Einträge', () => {
    const spaeter = analysiere(demo, '2027-02-24').warnungen
    expect(spaeter.filter((w) => w.typ === 'UEBERLAST_TAG').map((w) => w.datum)).toEqual(['2027-03-01'])
    expect(spaeter.filter((w) => w.typ === 'UEBERLAST_PERSON')).toEqual([])

    const erledigt = mit(demo, 'AR-7', { erledigt: true })
    expect(analysiere(erledigt, HEUTE).warnungen.some((w) => w.typ === 'PUFFER_KNAPP' && w.eintragIds[0] === 'AR-7')).toBe(false)
  })
})
