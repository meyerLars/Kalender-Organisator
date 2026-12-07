import { describe, expect, it } from 'vitest'
import { besterTag } from './besterTag.ts'
import { verschiebe } from './verschieben.ts'
import { ladeDemo, tiefEinfrieren } from './testhilfen.ts'
import type { Eintrag } from './typen.ts'

const HEUTE = '2027-02-01'
const start = (plan: ReturnType<typeof ladeDemo>, id: string) => plan.eintraege.find((e) => e.id === id)!.start

describe('Abnahme M2: Szenario A „Freigabe rutscht eine Woche“', () => {
  const r = verschiebe(ladeDemo(), 'AR-5', '2027-03-08', HEUTE)

  it('zieht AR-6 von 04.03. auf 09.03., AR-7 und AR-8 bleiben', () => {
    expect(start(r.plan, 'AR-6')).toBe('2027-03-09')
    expect(start(r.plan, 'AR-7')).toBe('2027-03-10')
    expect(start(r.plan, 'AR-8')).toBe('2027-03-25')
    expect(r.aenderungen.map((a) => [a.id, a.alt, a.neu])).toEqual([
      ['AR-5', '2027-03-01', '2027-03-08'],
      ['AR-6', '2027-03-04', '2027-03-09'],
    ])
  })

  it('hat 0 Konflikte und eine SLOT-Warnung für AR-5', () => {
    expect(r.konflikte).toEqual([])
    expect(r.warnungen.filter((w) => w.typ === 'SLOT').map((w) => w.eintragIds)).toEqual([['AR-5']])
  })

  it('bewertet 09.03. mit 20 und 10.03. mit 34', () => {
    const plan = verschiebe(ladeDemo(), 'AR-5', '2027-03-08', HEUTE).plan
    // AR-6 wieder auf den alten Tag, um die Bewertung im Fenster nachzurechnen
    const ar6 = { ...plan.eintraege.find((e) => e.id === 'AR-6')!, start: '2027-03-04' }
    const v = besterTag(plan, { eintrag: ar6, altesDatum: '2027-03-04', fenster: { fruehest: '2027-03-09', spaetest: '2027-03-10' } }, HEUTE)
    expect(v.vorschlaege.map((x) => [x.start, x.bewertung])).toEqual([
      ['2027-03-09', 20],
      ['2027-03-10', 34],
    ])
    expect(v.vorschlaege[0]!.komponenten).toEqual({
      tageslast: 0,
      personenlast: 0,
      nachbartage: 12,
      sitzungstag: 0,
      pufferFehlt: 5,
      verschiebung: 3,
    })
  })
})

describe('Abnahme M2: Szenario B „Freigabe rutscht zu weit“', () => {
  const r = verschiebe(ladeDemo(), 'AR-5', '2027-03-11', HEUTE)

  it('zieht AR-6 auf 12.03. und AR-7 auf 15.03., AR-8 bleibt am 25.03.', () => {
    expect(start(r.plan, 'AR-6')).toBe('2027-03-12')
    expect(start(r.plan, 'AR-7')).toBe('2027-03-15')
    expect(start(r.plan, 'AR-8')).toBe('2027-03-25')
  })

  it('meldet FIX_VERLETZT zwischen AR-7 und AR-8', () => {
    expect(r.konflikte.some((k) => k.typ === 'FIX_VERLETZT' && k.eintragIds.join() === 'AR-7,AR-8')).toBe(true)
  })
})

describe('Abnahme M2: Szenario C „Final-Check fällt in den Urlaub“', () => {
  const r = verschiebe(ladeDemo(), 'AR-3', '2027-02-22', HEUTE)

  it('meldet ABWESENHEIT für RF', () => {
    expect(r.konflikte.filter((k) => k.typ === 'ABWESENHEIT').map((k) => [k.personId, k.eintragIds])).toEqual([['RF', ['AR-3']]])
  })

  it('schlägt nur Tage bis 19.02. vor, nicht den 18.02., jeden mit Begründung', () => {
    const ar3 = r.plan.eintraege.find((e) => e.id === 'AR-3')!
    const v = besterTag(r.plan, { eintrag: ar3, altesDatum: ar3.start }, HEUTE)
    expect(v.vorschlaege.length).toBeGreaterThan(0)
    for (const x of v.vorschlaege) {
      expect(x.start <= '2027-02-19', x.start).toBe(true)
      expect(x.start).not.toBe('2027-02-18')
      expect(x.begruendung).toContain('RF')
    }
    expect(v.ausschluesse.map((a) => a.grund)).toEqual(expect.arrayContaining(['ABWESEND', 'PERSON_VOLL']))
  })
})

describe('Abnahme M2: Szenario D „Neuen Termin einplanen“', () => {
  const neu: Eintrag = {
    id: 'NEU-1',
    gremiumId: 'AR',
    titel: 'Abstimmung Vorstand',
    art: 'aufgabe',
    start: '2027-03-08',
    ende: null,
    uhrzeit: null,
    fix: false,
    beteiligte: ['RF'],
    unterlageId: null,
    station: null,
    slot: null,
    erledigt: false,
    notiz: null,
  }
  const v = besterTag(
    ladeDemo(),
    {
      eintrag: neu,
      abhaengigkeiten: [
        { von: 'AR-4', nach: 'NEU-1', mindestabstand: { wert: 1, einheit: 'arbeitstage' }, quelle: 'bestaetigt' },
        { von: 'NEU-1', nach: 'AR-8', mindestabstand: { wert: 5, einheit: 'arbeitstage' }, quelle: 'bestaetigt' },
      ],
    },
    HEUTE,
  )

  it('schlägt nur Tage zwischen 08.03. und 18.03.2027 vor, sortiert nach Bewertung', () => {
    expect(v.fruehest).toBe('2027-02-24')
    expect(v.spaetest).toBe('2027-03-18')
    expect(v.vorschlaege).toHaveLength(3)
    for (const x of v.vorschlaege) {
      expect(x.start >= '2027-03-08' && x.start <= '2027-03-18', x.start).toBe(true)
    }
    const b = v.vorschlaege.map((x) => x.bewertung)
    expect(b).toEqual([...b].sort((p, q) => p - q))
    expect(v.ausschluesse.find((a) => a.grund === 'ABWESEND')!.anzahl).toBe(8) // 24.02.–05.03.
  })
})

describe('Bester Tag ohne Lösung', () => {
  it('meldet Gründe und Optionen statt einen schlechten Tag zu setzen', () => {
    const plan = ladeDemo()
    const ar3 = plan.eintraege.find((e) => e.id === 'AR-3')!
    const v = besterTag(plan, { eintrag: ar3, fenster: { fruehest: '2027-02-22', spaetest: '2027-02-26' } }, HEUTE)
    expect(v.vorschlaege).toEqual([])
    expect(v.meldung).toBe(
      'Kein passender Tag zwischen 22.02.2027 und 26.02.2027. Ausgeschlossen: 5× beteiligte Person abwesend. Möglich: Limit um 1 erhöhen oder das Fenster verlassen (erzeugt einen Konflikt).',
    )
  })
})

describe('Verschieben', () => {
  it('zieht Vorgänger nach vorne, wenn ein Eintrag früher liegt', () => {
    // AR-7 auf 05.03.: AR-6 (04.03.) muss spätestens 04.03. liegen → bleibt; AR-7 auf 03.03.: AR-6 muss nach vorne
    const r = verschiebe(ladeDemo(), 'AR-7', '2027-03-03', HEUTE)
    const ar6 = r.aenderungen.find((a) => a.id === 'AR-6')!
    expect(ar6.neu).toBe('2027-03-02')
    expect(r.konflikte).toEqual([])
  })

  it('bewegt feste Einträge nie automatisch', () => {
    const r = verschiebe(ladeDemo(), 'AR-7', '2027-03-20', HEUTE)
    expect(r.aenderungen.map((a) => a.id)).toEqual(['AR-7'])
    expect(r.konflikte.map((k) => k.typ)).toContain('FIX_VERLETZT')
  })

  it('verändert den Plan nicht', () => {
    const plan = tiefEinfrieren(ladeDemo())
    expect(() => verschiebe(plan, 'AR-5', '2027-03-11', HEUTE)).not.toThrow()
    expect(start(plan, 'AR-5')).toBe('2027-03-01')
  })

  it('behält die Dauer mehrtägiger Einträge in Arbeitstagen', () => {
    const r = verschiebe(ladeDemo(), 'AR-2', '2027-03-22', HEUTE) // Mo–Fr über Ostern: 22.–26.03. → Ende 30.03.
    const ar2 = r.plan.eintraege.find((e) => e.id === 'AR-2')!
    expect([ar2.start, ar2.ende]).toEqual(['2027-03-22', '2027-03-30'])
  })
})
