import { describe, expect, it } from 'vitest'
import demoJson from '../../data/demo/demo-zyklus.json'
import type { Plan } from './typen.ts'

// Bis zum zod-Schema (M1) nur eine Typzusicherung; der Test prüft die Struktur.
const demo = demoJson as Plan

describe('Demo-Daten', () => {
  it('haben Schema-Version 1 und einen Titel', () => {
    expect(demo.schemaVersion).toBe(1)
    expect(demo.meta.titel).not.toBe('')
  })

  it('enthalten 32 Einträge, 5 Gremien und 8 Unterlagen', () => {
    expect(demo.eintraege).toHaveLength(32)
    expect(demo.gremien).toHaveLength(5)
    expect(demo.unterlagen).toHaveLength(8)
  })

  it('haben eindeutige Eintrags-IDs', () => {
    const ids = demo.eintraege.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('verweisen nur auf vorhandene Gremien, Unterlagen, Personen und Slot-Serien', () => {
    const gremien = new Set(demo.gremien.map((g) => g.id))
    const unterlagen = new Set(demo.unterlagen.map((u) => u.id))
    const personen = new Set(demo.personen.map((p) => p.id))
    const serien = new Set(demo.slotSerien.map((s) => s.id))
    const eintraege = new Set(demo.eintraege.map((e) => e.id))

    for (const e of demo.eintraege) {
      expect(gremien, `Gremium von ${e.id}`).toContain(e.gremiumId)
      if (e.unterlageId) expect(unterlagen, `Unterlage von ${e.id}`).toContain(e.unterlageId)
      if (e.slot) expect(serien, `Slot von ${e.id}`).toContain(e.slot)
      for (const p of e.beteiligte) expect(personen, `Beteiligte von ${e.id}`).toContain(p)
    }
    for (const u of demo.unterlagen) expect(gremien, `Gremium von ${u.id}`).toContain(u.gremiumId)
    for (const a of demo.abwesenheiten) expect(personen).toContain(a.personId)
    for (const a of demo.abhaengigkeiten) {
      expect(eintraege, `von ${a.von}`).toContain(a.von)
      expect(eintraege, `nach ${a.nach}`).toContain(a.nach)
    }
  })

  it('enthalten nur ISO-Daten im Format YYYY-MM-DD', () => {
    const iso = /^\d{4}-\d{2}-\d{2}$/
    for (const e of demo.eintraege) {
      expect(e.start).toMatch(iso)
      if (e.ende) expect(e.ende).toMatch(iso)
    }
  })

  it('haben genau ein Zielgremium', () => {
    expect(demo.gremien.filter((g) => g.istZiel)).toHaveLength(1)
  })
})
