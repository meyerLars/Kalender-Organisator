// Abhängigkeitsgraph: Vorgänger, Nachfolger, topologische Reihenfolge, Zyklenprüfung (ANFORDERUNGEN 4.2).

import type { Abhaengigkeit, Plan } from './typen.ts'

export function vorgaenger(plan: Plan, id: string): Abhaengigkeit[] {
  return plan.abhaengigkeiten.filter((a) => a.nach === id)
}

export function nachfolger(plan: Plan, id: string): Abhaengigkeit[] {
  return plan.abhaengigkeiten.filter((a) => a.von === id)
}

function nachbarn(plan: Plan): Map<string, string[]> {
  const n = new Map<string, string[]>(plan.eintraege.map((e) => [e.id, []]))
  for (const a of plan.abhaengigkeiten) n.get(a.von)?.push(a.nach)
  return n
}

/** Findet einen Zyklus und gibt ihn als Pfad zurück (erstes = letztes Element), sonst null. */
export function findeZyklus(plan: Plan): string[] | null {
  const n = nachbarn(plan)
  const zustand = new Map<string, 'offen' | 'fertig'>()
  const pfad: string[] = []

  function besuche(id: string): string[] | null {
    zustand.set(id, 'offen')
    pfad.push(id)
    for (const weiter of n.get(id) ?? []) {
      if (zustand.get(weiter) === 'offen') return [...pfad.slice(pfad.indexOf(weiter)), weiter]
      if (!zustand.has(weiter)) {
        const z = besuche(weiter)
        if (z) return z
      }
    }
    pfad.pop()
    zustand.set(id, 'fertig')
    return null
  }

  for (const id of n.keys()) {
    if (!zustand.has(id)) {
      const z = besuche(id)
      if (z) return z
    }
  }
  return null
}

/** Einträge so sortiert, dass jeder Vorgänger vor seinen Nachfolgern steht (Kahn). Wirft bei Zyklen. */
export function topologischeReihenfolge(plan: Plan): string[] {
  const n = nachbarn(plan)
  const eingang = new Map<string, number>([...n.keys()].map((id) => [id, 0]))
  for (const a of plan.abhaengigkeiten) eingang.set(a.nach, (eingang.get(a.nach) ?? 0) + 1)

  // Bei gleichem Rang in der Reihenfolge der Daten, damit das Ergebnis stabil ist.
  const bereit = [...n.keys()].filter((id) => eingang.get(id) === 0)
  const ergebnis: string[] = []
  while (bereit.length > 0) {
    const id = bereit.shift()!
    ergebnis.push(id)
    for (const weiter of n.get(id) ?? []) {
      const rest = (eingang.get(weiter) ?? 0) - 1
      eingang.set(weiter, rest)
      if (rest === 0) bereit.push(weiter)
    }
  }
  if (ergebnis.length !== n.size) {
    throw new Error(`Die Abhängigkeiten enthalten einen Zyklus: ${(findeZyklus(plan) ?? []).join(' → ')}`)
  }
  return ergebnis
}

/** Kürzester Weg von start nach ziel entlang der Abhängigkeiten (Breitensuche), sonst null. */
export function findeWeg(plan: Plan, start: string, ziel: string): string[] | null {
  const n = nachbarn(plan)
  const herkunft = new Map<string, string | null>([[start, null]])
  const warteschlange = [start]
  while (warteschlange.length > 0) {
    const id = warteschlange.shift()!
    if (id === ziel) {
      const weg = [id]
      for (let h = herkunft.get(id); h != null; h = herkunft.get(h)) weg.unshift(h)
      return weg
    }
    for (const weiter of n.get(id) ?? []) {
      if (!herkunft.has(weiter)) {
        herkunft.set(weiter, id)
        warteschlange.push(weiter)
      }
    }
  }
  return null
}

export type Ergebnis<T> = ({ ok: true } & T) | { ok: false; fehler: string }

/** Legt eine Abhängigkeit an. Lehnt Zyklen, Selbstbezug, Doppelte und unbekannte Einträge mit Meldung ab. */
export function fuegeAbhaengigkeitHinzu(plan: Plan, neu: Abhaengigkeit): Ergebnis<{ plan: Plan }> {
  const ids = new Set(plan.eintraege.map((e) => e.id))
  for (const id of [neu.von, neu.nach]) {
    if (!ids.has(id)) return { ok: false, fehler: `Eintrag „${id}“ gibt es nicht.` }
  }
  if (neu.von === neu.nach) {
    return { ok: false, fehler: `Ein Eintrag kann nicht von sich selbst abhängen (${neu.von}).` }
  }
  if (plan.abhaengigkeiten.some((a) => a.von === neu.von && a.nach === neu.nach)) {
    return { ok: false, fehler: `Die Abhängigkeit ${neu.von} → ${neu.nach} gibt es schon.` }
  }
  // Zyklus genau dann, wenn es schon einen Weg von nach zurück zu von gibt.
  const weg = findeWeg(plan, neu.nach, neu.von)
  if (weg) {
    return {
      ok: false,
      fehler: `${neu.von} → ${neu.nach} würde einen Zyklus erzeugen: ${[...weg, neu.nach].join(' → ')}. Abhängigkeiten dürfen nicht im Kreis laufen.`,
    }
  }
  return { ok: true, plan: { ...plan, abhaengigkeiten: [...plan.abhaengigkeiten, neu] } }
}
