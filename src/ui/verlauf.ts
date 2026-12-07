// Undo/Redo für übernommene Änderungen (ANFORDERUNGEN 4.5, Schritt 7). Reiner Reducer, testbar.

import type { Plan } from '../engine/typen.ts'

export interface Verlauf {
  plan: Plan
  zurueck: { plan: Plan; beschreibung: string }[]
  vor: { plan: Plan; beschreibung: string }[]
  /** Beschreibung der zuletzt übernommenen Änderung */
  zuletzt: string | null
}

export type VerlaufAktion =
  | { typ: 'setzen'; plan: Plan; beschreibung: string }
  | { typ: 'rueckgaengig' }
  | { typ: 'wiederholen' }
  | { typ: 'ersetzen'; plan: Plan }

const MAX_SCHRITTE = 100

export function starteVerlauf(plan: Plan): Verlauf {
  return { plan, zurueck: [], vor: [], zuletzt: null }
}

export function verlaufReducer(v: Verlauf, a: VerlaufAktion): Verlauf {
  switch (a.typ) {
    case 'setzen':
      return {
        plan: a.plan,
        zurueck: [...v.zurueck, { plan: v.plan, beschreibung: a.beschreibung }].slice(-MAX_SCHRITTE),
        vor: [],
        zuletzt: a.beschreibung,
      }
    case 'rueckgaengig': {
      const letzter = v.zurueck.at(-1)
      if (!letzter) return v
      return {
        plan: letzter.plan,
        zurueck: v.zurueck.slice(0, -1),
        vor: [...v.vor, { plan: v.plan, beschreibung: letzter.beschreibung }],
        zuletzt: `Rückgängig: ${letzter.beschreibung}`,
      }
    }
    case 'wiederholen': {
      const naechster = v.vor.at(-1)
      if (!naechster) return v
      return {
        plan: naechster.plan,
        zurueck: [...v.zurueck, { plan: v.plan, beschreibung: naechster.beschreibung }],
        vor: v.vor.slice(0, -1),
        zuletzt: `Wiederholt: ${naechster.beschreibung}`,
      }
    }
    case 'ersetzen':
      return starteVerlauf(a.plan)
  }
}
