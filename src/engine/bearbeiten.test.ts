import { describe, expect, it } from 'vitest'
import {
  aktualisiereEintrag,
  entferneAbhaengigkeit,
  entferneEintrag,
  fuegeEintragHinzu,
  leererEintrag,
  neueEintragId,
} from './bearbeiten.ts'
import { ladeDemo, tiefEinfrieren } from './testhilfen.ts'

describe('Bearbeiten', () => {
  const plan = tiefEinfrieren(ladeDemo())

  it('vergibt die nächste freie ID je Gremium', () => {
    expect(neueEintragId(plan, 'AR')).toBe('AR-9')
    expect(neueEintragId(plan, 'XY')).toBe('XY-1')
  })

  it('legt einen Eintrag mit Abhängigkeiten an', () => {
    const e = { ...leererEintrag(plan, 'AR', '2027-03-15'), titel: 'Abstimmung Vorstand' }
    const r = fuegeEintragHinzu(plan, e, [
      { von: 'AR-4', nach: e.id, mindestabstand: { wert: 1, einheit: 'arbeitstage' }, quelle: 'bestaetigt' },
    ])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.plan.eintraege).toHaveLength(33)
    expect(r.plan.abhaengigkeiten).toHaveLength(31)
  })

  it('lehnt leere Titel, doppelte IDs und Zyklen ab', () => {
    const e = leererEintrag(plan, 'AR', '2027-03-15')
    expect(fuegeEintragHinzu(plan, e)).toEqual({ ok: false, fehler: 'Bitte einen Titel angeben.' })
    expect(fuegeEintragHinzu(plan, { ...e, id: 'AR-1', titel: 'x' }).ok).toBe(false)
    const mitTitel = { ...e, titel: 'x' }
    const r = fuegeEintragHinzu(plan, mitTitel, [
      { von: 'AR-8', nach: mitTitel.id, mindestabstand: { wert: 0, einheit: 'arbeitstage' }, quelle: 'vermutet' },
      { von: mitTitel.id, nach: 'AR-1', mindestabstand: { wert: 0, einheit: 'arbeitstage' }, quelle: 'vermutet' },
    ])
    expect(r.ok ? '' : r.fehler).toMatch(/Zyklus/)
  })

  it('aktualisiert und entfernt', () => {
    const ar1 = plan.eintraege.find((e) => e.id === 'AR-1')!
    const r = aktualisiereEintrag(plan, { ...ar1, notiz: 'neu' })
    expect(r.ok && r.plan.eintraege.find((e) => e.id === 'AR-1')!.notiz).toBe('neu')
    const ohne = entferneEintrag(plan, 'AR-4')
    expect(ohne.eintraege).toHaveLength(31)
    expect(ohne.abhaengigkeiten.some((a) => a.von === 'AR-4' || a.nach === 'AR-4')).toBe(false)
    expect(entferneAbhaengigkeit(plan, 'AR-1', 'AR-4').abhaengigkeiten).toHaveLength(29)
  })
})
