// Fenster (frühester/spätester Start) und Puffer je Eintrag (ANFORDERUNGEN 4.2, 4.3).

import { addTage, maxDatum, minDatum } from './datum.ts'
import { nachfolger, topologischeReihenfolge, vorgaenger } from './graph.ts'
import { erstelleKalender, type Kalender } from './kalender.ts'
import type { Abstand, Eintrag, IsoDatum, Plan } from './typen.ts'

export interface Fenster {
  /** null = keine Untergrenze (keine Vorgänger) */
  fruehest: IsoDatum | null
  /** null = keine Obergrenze (keine Nachfolger mit Anker) */
  spaetest: IsoDatum | null
  /** Arbeitstage von start bis spaetest; null ohne Obergrenze. Negativ = zu spät. */
  puffer: number | null
  /** Bewegt sich nie automatisch: fix, erledigt oder Slot ohne gepflegte Serie. */
  fest: boolean
}

export function kalenderFuer(plan: Plan): Kalender {
  return erstelleKalender(plan.einstellungen)
}

export function endeVon(e: Eintrag): IsoDatum {
  return e.ende ?? e.start
}

/** Zusätzliche Arbeitstage nach dem Start (0 = eintägig). Die Dauer bleibt beim Verschieben gleich. */
export function dauerArbeitstage(e: Eintrag, kal: Kalender): number {
  return e.ende ? Math.max(0, kal.arbeitstageZwischen(e.start, e.ende)) : 0
}

/**
 * Ist der Eintrag fest? fix, erledigt (ist schon passiert) oder Slot-Eintrag,
 * dessen Serie nicht gepflegt ist (ENTSCHEIDUNGEN E9).
 */
export function istFest(plan: Plan, e: Eintrag): boolean {
  if (e.fix || e.erledigt) return true
  if (e.slot) return !plan.slotSerien.find((s) => s.id === e.slot)?.gepflegt
  return false
}

/** Frühester Start des Nachfolgers, wenn der Vorgänger am Datum endeVorgaenger endet (4.2). */
export function fruehesterStartNach(endeVorgaenger: IsoDatum, abstand: Abstand, kal: Kalender): IsoDatum {
  return abstand.einheit === 'arbeitstage'
    ? kal.addArbeitstage(endeVorgaenger, abstand.wert)
    : kal.naechsterArbeitstag(addTage(endeVorgaenger, abstand.wert))
}

/** Spätestes Ende des Vorgängers, damit der Nachfolger spätestens am Datum startNachfolger starten kann. */
export function spaetestesEndeVor(startNachfolger: IsoDatum, abstand: Abstand, kal: Kalender): IsoDatum {
  const letzterTag = kal.vorherigerArbeitstag(startNachfolger)
  return abstand.einheit === 'arbeitstage'
    ? kal.addArbeitstage(letzterTag, -abstand.wert)
    : kal.vorherigerArbeitstag(addTage(letzterTag, -abstand.wert))
}

/**
 * Fenster aller Einträge.
 * Frühest: aus dem aktuellen Ende der direkten Vorgänger (ENTSCHEIDUNGEN E17).
 * Spätest: rückwärts aus dem spätesten Start der Nachfolger, verankert an festen Einträgen.
 * optionen.beweglich: dieser Eintrag wird wie ein beweglicher behandelt (für „Besten Tag vorschlagen“).
 */
export function berechneFenster(plan: Plan, optionen: { beweglich?: string } = {}): Map<string, Fenster> {
  const kal = kalenderFuer(plan)
  const eintrag = new Map(plan.eintraege.map((e) => [e.id, e]))
  const reihenfolge = topologischeReihenfolge(plan)
  const spaetest = new Map<string, IsoDatum | null>()

  for (const id of [...reihenfolge].reverse()) {
    const e = eintrag.get(id)!
    if (istFest(plan, e) && id !== optionen.beweglich) {
      spaetest.set(id, e.start)
      continue
    }
    let grenze: IsoDatum | null = null
    for (const a of nachfolger(plan, id)) {
      const s = spaetest.get(a.nach)
      if (s == null) continue
      const ende = spaetestesEndeVor(s, a.mindestabstand, kal)
      grenze = grenze === null ? ende : minDatum(grenze, ende)
    }
    spaetest.set(id, grenze === null ? null : kal.addArbeitstage(grenze, -dauerArbeitstage(e, kal)))
  }

  const ergebnis = new Map<string, Fenster>()
  for (const e of plan.eintraege) {
    const fest = istFest(plan, e) && e.id !== optionen.beweglich
    let fruehest: IsoDatum | null = null
    if (fest) fruehest = e.start
    else {
      for (const a of vorgaenger(plan, e.id)) {
        const v = eintrag.get(a.von)!
        const f = fruehesterStartNach(endeVon(v), a.mindestabstand, kal)
        fruehest = fruehest === null ? f : maxDatum(fruehest, f)
      }
    }
    const s = spaetest.get(e.id) ?? null
    ergebnis.set(e.id, {
      fruehest,
      spaetest: s,
      puffer: s === null ? null : kal.arbeitstageZwischen(e.start, s),
      fest,
    })
  }
  return ergebnis
}
