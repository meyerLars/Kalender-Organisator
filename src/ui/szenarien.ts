// Demo-Szenarien für die Präsentation (ANFORDERUNGEN 7). Jedes zeigt nur eine Vorschau.

import type { Plan } from '../engine/typen.ts'
import type { Verbindung } from './dialoge/BearbeitenDialog.tsx'

export type Szenario =
  | { key: string; titel: string; beschreibung: string; art: 'verschieben'; id: string; neuerStart: string; braucht: string[] }
  | {
      key: string
      titel: string
      beschreibung: string
      art: 'neu'
      eintrag: { titel: string; gremiumId: string; beteiligte: string[] }
      vorgaenger: Verbindung[]
      nachfolger: Verbindung[]
      braucht: string[]
    }

export const SZENARIEN: Szenario[] = [
  {
    key: 'A',
    titel: 'Freigabe rutscht eine Woche',
    beschreibung: 'AR-5 vom 01.03. auf den 08.03.2027',
    art: 'verschieben',
    id: 'AR-5',
    neuerStart: '2027-03-08',
    braucht: ['AR-5', 'AR-6', 'AR-7', 'AR-8'],
  },
  {
    key: 'B',
    titel: 'Freigabe rutscht zu weit: Sitzung in Gefahr',
    beschreibung: 'AR-5 auf den 11.03.2027',
    art: 'verschieben',
    id: 'AR-5',
    neuerStart: '2027-03-11',
    braucht: ['AR-5', 'AR-6', 'AR-7', 'AR-8'],
  },
  {
    key: 'C',
    titel: 'Final-Check fällt in den Urlaub',
    beschreibung: 'AR-3 auf den 22.02.2027, dann besten Tag vorschlagen',
    art: 'verschieben',
    id: 'AR-3',
    neuerStart: '2027-02-22',
    braucht: ['AR-3'],
  },
  {
    key: 'D',
    titel: 'Neuen Termin einplanen',
    beschreibung: '„Abstimmung Vorstand“ mit RF, nach AR-4, vor AR-8',
    art: 'neu',
    eintrag: { titel: 'Abstimmung Vorstand', gremiumId: 'AR', beteiligte: ['RF'] },
    vorgaenger: [{ id: 'AR-4', wert: 1, einheit: 'arbeitstage' }],
    nachfolger: [{ id: 'AR-8', wert: 5, einheit: 'arbeitstage' }],
    braucht: ['AR-4', 'AR-8'],
  },
]

/** Szenarien passen nur zu den Demo-Daten: Sind die Einträge da? */
export function szenarioMoeglich(plan: Plan, s: Szenario): boolean {
  const ids = new Set(plan.eintraege.map((e) => e.id))
  const personen = new Set(plan.personen.map((p) => p.id))
  return s.braucht.every((id) => ids.has(id)) && (s.art !== 'neu' || s.eintrag.beteiligte.every((p) => personen.has(p)))
}
