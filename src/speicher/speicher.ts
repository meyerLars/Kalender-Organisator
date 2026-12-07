// Speicherung im Browser hinter einer Schnittstelle (ANFORDERUNGEN 6). Später austauschbar (z. B. Server).

import { pruefePlan, type PruefErgebnis } from '../engine/schema.ts'
import type { IsoDatum, Plan } from '../engine/typen.ts'

export interface Sitzung {
  plan: Plan
  /** Stichtag für die Engine („heute“) */
  heute: IsoDatum
}

export interface PlanSpeicher {
  laden(): Sitzung | null
  speichern(sitzung: Sitzung): void
  loeschen(): void
}

/** Schlüssel mit Schema-Version, damit eine spätere Version alte Daten erkennt. */
export const SPEICHER_SCHLUESSEL = 'kalender-organisator:v1'

/** Minimaler Ausschnitt von Storage, damit Tests ohne Browser laufen. */
export type SchluesselSpeicher = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function browserSpeicher(storage: SchluesselSpeicher, schluessel = SPEICHER_SCHLUESSEL): PlanSpeicher {
  return {
    laden() {
      const text = storage.getItem(schluessel)
      if (!text) return null
      try {
        const daten = JSON.parse(text) as { plan?: unknown; heute?: unknown }
        const r = pruefePlan(daten.plan)
        if (!r.ok || typeof daten.heute !== 'string') return null
        return { plan: r.plan, heute: daten.heute }
      } catch {
        return null
      }
    },
    speichern(sitzung) {
      storage.setItem(schluessel, JSON.stringify(sitzung))
    },
    loeschen() {
      storage.removeItem(schluessel)
    },
  }
}

export function exportiereJson(plan: Plan): string {
  return `${JSON.stringify(plan, null, 2)}\n`
}

/** Liest eine JSON-Datei und prüft sie gegen das Schema. */
export function importiereJson(text: string): PruefErgebnis {
  let daten: unknown
  try {
    daten = JSON.parse(text)
  } catch (e) {
    return { ok: false, fehler: [`Die Datei ist kein gültiges JSON: ${(e as Error).message}`] }
  }
  return pruefePlan(daten)
}
