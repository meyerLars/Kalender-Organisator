// Reine Bearbeitungsfunktionen für Einträge und Abhängigkeiten. Geben neue Pläne zurück.

import { fuegeAbhaengigkeitHinzu, type Ergebnis } from './graph.ts'
import type { Abhaengigkeit, Eintrag, Plan } from './typen.ts'

/** Nächste freie ID im Muster GREMIUM-n */
export function neueEintragId(plan: Plan, gremiumId: string): string {
  const nummern = plan.eintraege
    .map((e) => e.id.match(new RegExp(`^${gremiumId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(\\d+)$`)))
    .map((m) => (m ? Number(m[1]) : 0))
  return `${gremiumId}-${Math.max(0, ...nummern) + 1}`
}

export function leererEintrag(plan: Plan, gremiumId: string, start: string): Eintrag {
  return {
    id: neueEintragId(plan, gremiumId),
    gremiumId,
    titel: '',
    art: 'aufgabe',
    start,
    ende: null,
    uhrzeit: null,
    fix: false,
    beteiligte: [],
    unterlageId: null,
    station: null,
    slot: null,
    erledigt: false,
    notiz: null,
  }
}

function pruefeEintrag(plan: Plan, e: Eintrag): string | null {
  if (!e.titel.trim()) return 'Bitte einen Titel angeben.'
  if (!plan.gremien.some((g) => g.id === e.gremiumId)) return `Gremium „${e.gremiumId}“ gibt es nicht.`
  if (e.ende !== null && e.ende < e.start) return 'Das Ende liegt vor dem Start.'
  return null
}

/** Ersetzt einen Eintrag (gleiche id). Datumsänderungen mit Kaskade laufen über verschiebe(). */
export function aktualisiereEintrag(plan: Plan, e: Eintrag): Ergebnis<{ plan: Plan }> {
  if (!plan.eintraege.some((x) => x.id === e.id)) return { ok: false, fehler: `Eintrag „${e.id}“ gibt es nicht.` }
  const fehler = pruefeEintrag(plan, e)
  if (fehler) return { ok: false, fehler }
  return { ok: true, plan: { ...plan, eintraege: plan.eintraege.map((x) => (x.id === e.id ? e : x)) } }
}

/** Legt einen neuen Eintrag samt Abhängigkeiten an. Zyklen und ungültige Angaben werden abgelehnt. */
export function fuegeEintragHinzu(plan: Plan, e: Eintrag, abhaengigkeiten: Abhaengigkeit[] = []): Ergebnis<{ plan: Plan }> {
  if (plan.eintraege.some((x) => x.id === e.id)) return { ok: false, fehler: `Die ID „${e.id}“ ist schon vergeben.` }
  const fehler = pruefeEintrag(plan, e)
  if (fehler) return { ok: false, fehler }
  let neu: Plan = { ...plan, eintraege: [...plan.eintraege, e] }
  for (const a of abhaengigkeiten) {
    const r = fuegeAbhaengigkeitHinzu(neu, a)
    if (!r.ok) return r
    neu = r.plan
  }
  return { ok: true, plan: neu }
}

/** Entfernt einen Eintrag und alle seine Abhängigkeiten. */
export function entferneEintrag(plan: Plan, id: string): Plan {
  return {
    ...plan,
    eintraege: plan.eintraege.filter((e) => e.id !== id),
    abhaengigkeiten: plan.abhaengigkeiten.filter((a) => a.von !== id && a.nach !== id),
  }
}

export function entferneAbhaengigkeit(plan: Plan, von: string, nach: string): Plan {
  return { ...plan, abhaengigkeiten: plan.abhaengigkeiten.filter((a) => !(a.von === von && a.nach === nach)) }
}
