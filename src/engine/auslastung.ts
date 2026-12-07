// Belegte Tage und Last je Tag bzw. je Person und Tag (ANFORDERUNGEN 4.1, 4.4).

import type { Kalender } from './kalender.ts'
import type { Eintrag, IsoDatum, Plan } from './typen.ts'

/** Eintägige Einträge belegen ihren Tag, mehrtägige jeden Arbeitstag von start bis ende. */
export function belegteTage(e: Eintrag, kal: Kalender): IsoDatum[] {
  if (!e.ende || e.ende === e.start) return [e.start]
  const tage = kal.arbeitstageImBereich(e.start, e.ende)
  return tage.length > 0 ? tage : [e.start]
}

export interface Auslastung {
  /** Datum → IDs der Einträge an dem Tag */
  proTag: Map<IsoDatum, string[]>
  /** Person → Datum → IDs der Einträge der Person an dem Tag */
  proPersonUndTag: Map<string, Map<IsoDatum, string[]>>
}

export function berechneAuslastung(plan: Plan, kal: Kalender): Auslastung {
  const proTag = new Map<IsoDatum, string[]>()
  const proPersonUndTag = new Map<string, Map<IsoDatum, string[]>>()
  for (const e of plan.eintraege) {
    for (const tag of belegteTage(e, kal)) {
      proTag.set(tag, [...(proTag.get(tag) ?? []), e.id])
      for (const p of e.beteiligte) {
        const tage = proPersonUndTag.get(p) ?? new Map<IsoDatum, string[]>()
        tage.set(tag, [...(tage.get(tag) ?? []), e.id])
        proPersonUndTag.set(p, tage)
      }
    }
  }
  return { proTag, proPersonUndTag }
}
