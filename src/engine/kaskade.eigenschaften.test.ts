// Eigenschaftstest: Kaskaden enden immer, jeder Eintrag bewegt sich höchstens einmal,
// feste Einträge bewegen sich nie automatisch, Eingaben bleiben unverändert.
import { describe, expect, it } from 'vitest'
import { addTage } from './datum.ts'
import { verschiebe } from './verschieben.ts'
import { ladeDemo, tiefEinfrieren } from './testhilfen.ts'
import type { Abhaengigkeit, Eintrag, Plan } from './typen.ts'

/** Reproduzierbarer Zufall (mulberry32) */
function zufall(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function zufallsPlan(seed: number): Plan {
  const r = zufall(seed)
  const basis = ladeDemo()
  const n = 5 + Math.floor(r() * 25)
  const eintraege: Eintrag[] = Array.from({ length: n }, (_, i) => {
    const start = addTage('2027-02-01', Math.floor(r() * 60))
    return {
      id: `E${i}`,
      gremiumId: 'AR',
      titel: `Eintrag ${i}`,
      art: r() < 0.15 ? 'sitzung' : 'aufgabe',
      start,
      ende: r() < 0.2 ? addTage(start, 1 + Math.floor(r() * 5)) : null,
      uhrzeit: null,
      fix: r() < 0.15,
      beteiligte: r() < 0.5 ? ['RF'] : [],
      unterlageId: null,
      station: null,
      slot: null,
      erledigt: false,
      notiz: null,
    }
  })
  // Kanten nur von kleinerem zu größerem Index → garantiert azyklisch
  const abhaengigkeiten: Abhaengigkeit[] = []
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      if (r() < 0.15)
        abhaengigkeiten.push({
          von: `E${i}`,
          nach: `E${j}`,
          mindestabstand: { wert: Math.floor(r() * 4), einheit: r() < 0.3 ? 'kalendertage' : 'arbeitstage' },
          quelle: 'vermutet',
        })
  return { ...basis, eintraege, abhaengigkeiten }
}

describe('Kaskade (Eigenschaften, 300 zufällige Graphen)', () => {
  it('endet immer, bewegt jeden Eintrag höchstens einmal und feste nie automatisch', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const plan = tiefEinfrieren(zufallsPlan(seed))
      const r = zufall(seed * 7919)
      const x = plan.eintraege[Math.floor(r() * plan.eintraege.length)]!
      const ziel = addTage(x.start, Math.floor(r() * 30) - 15)

      const ergebnis = verschiebe(plan, x.id, ziel, '2027-01-15')

      const ids = ergebnis.aenderungen.map((a) => a.id)
      expect(new Set(ids).size, `seed ${seed}`).toBe(ids.length)
      for (const a of ergebnis.aenderungen) {
        if (a.id === x.id) continue
        const vorher = plan.eintraege.find((e) => e.id === a.id)!
        expect(vorher.fix, `seed ${seed}: fester Eintrag ${a.id} bewegt`).toBe(false)
        // Nachfolger nur nach hinten, Vorgänger nur nach vorne
        if (ziel > x.start) expect(a.neu > a.alt, `seed ${seed}`).toBe(true)
        else expect(a.neu < a.alt, `seed ${seed}`).toBe(true)
      }
    }
  })
})
