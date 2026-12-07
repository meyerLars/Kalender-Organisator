// Prüft die echten Daten aus data/private/ (nur lokal). Fehlen die Dateien (z. B. in CI), wird der Test übersprungen.
// Die erwarteten Werte stehen ebenfalls in data/private/ (erwartet.json), damit hier keine echten Begriffe stehen.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { analysiere } from './konflikte.ts'
import { pruefePlan } from './schema.ts'

const ordner = new URL('../../data/private/', import.meta.url)
const planDatei = new URL('ar-zyklus-2026.json', ordner)
const erwartetDatei = new URL('erwartet.json', ordner)

interface Erwartet {
  heute: string
  konflikte: number
  ueberlastTag: Record<string, 'gelb' | 'rot'>
  ueberlastPerson: { personId: string; datum: string; anzahl: number }[]
  spaetesterStart: Record<string, string>
}

describe.skipIf(!existsSync(planDatei) || !existsSync(erwartetDatei))('Abnahme M1: echte Daten (lokal)', () => {
  const lade = () => {
    const r = pruefePlan(JSON.parse(readFileSync(planDatei, 'utf8')))
    if (!r.ok) throw new Error(r.fehler.join('\n'))
    const erwartet = JSON.parse(readFileSync(erwartetDatei, 'utf8')) as Erwartet
    return { plan: r.plan, erwartet, analyse: analysiere(r.plan, erwartet.heute) }
  }

  it('besteht die Schema-Prüfung', () => {
    expect(() => lade()).not.toThrow()
  })

  it('hat die erwartete Anzahl Konflikte', () => {
    const { analyse, erwartet } = lade()
    expect(analyse.konflikte.map((k) => k.text)).toHaveLength(erwartet.konflikte)
  })

  it('warnt UEBERLAST_TAG an den erwarteten Tagen', () => {
    const { analyse, erwartet } = lade()
    const tag = analyse.warnungen.filter((w) => w.typ === 'UEBERLAST_TAG')
    expect(Object.fromEntries(tag.map((w) => [w.datum, w.ampel]))).toEqual(erwartet.ueberlastTag)
  })

  it('warnt UEBERLAST_PERSON wie erwartet', () => {
    const { analyse, erwartet } = lade()
    const person = analyse.warnungen
      .filter((w) => w.typ === 'UEBERLAST_PERSON')
      .map((w) => ({ personId: w.personId, datum: w.datum, anzahl: w.anzahl }))
    expect(person).toEqual(erwartet.ueberlastPerson)
  })

  it('hat die erwarteten spätesten Starts', () => {
    const { analyse, erwartet } = lade()
    for (const [id, datum] of Object.entries(erwartet.spaetesterStart)) {
      expect(analyse.fenster.get(id)?.spaetest, id).toBe(datum)
    }
  })
})
