// Verschiebt einen ganzen Plan zeitlich, z. B. damit die Demo „ab heute“ läuft.

import { addTage, tageZwischen } from './datum.ts'
import { kalenderFuer } from './fenster.ts'
import { topologischeReihenfolge } from './graph.ts'
import { analysiere } from './konflikte.ts'
import type { IsoDatum, Plan } from './typen.ts'

/** Alle Datumswerte des Plans um tage verschieben. Bei ganzen Wochen bleiben die Wochentage gleich. */
export function verschiebePlan(plan: Plan, tage: number): Plan {
  const v = (d: IsoDatum) => addTage(d, tage)
  return {
    ...plan,
    eintraege: plan.eintraege.map((e) => ({ ...e, start: v(e.start), ende: e.ende === null ? null : v(e.ende) })),
    abwesenheiten: plan.abwesenheiten.map((a) => ({ ...a, von: v(a.von), bis: v(a.bis) })),
    slotSerien: plan.slotSerien.map((s) => ({ ...s, termineBekannt: s.termineBekannt.map(v) })),
  }
}

export interface Anpassung {
  id: string
  feld: 'start' | 'ende'
  alt: IsoDatum
  neu: IsoDatum
  grund: string
}

/**
 * Setzt Einträge, deren Start oder Ende auf keinen Arbeitstag fällt (z. B. nach einer Verschiebung auf Feiertage),
 * auf den vorherigen oder nächsten Arbeitstag, je nachdem, was weniger Konflikte ergibt (bei Gleichstand: vorher).
 * Feste Einträge (Sitzungen) werden genauso behandelt, weil eine Sitzung am Feiertag in der Demo keinen Sinn ergibt.
 */
export function aufArbeitstageRunden(plan: Plan, heute: IsoDatum): { plan: Plan; anpassungen: Anpassung[] } {
  const kal = kalenderFuer(plan)
  const anpassungen: Anpassung[] = []
  let aktuell = plan
  const konflikte = (p: Plan) => analysiere(p, heute).konflikte.length

  for (const id of topologischeReihenfolge(plan)) {
    for (const feld of ['start', 'ende'] as const) {
      const e = aktuell.eintraege.find((x) => x.id === id)!
      const datum = e[feld]
      if (datum === null || kal.istArbeitstag(datum)) continue
      const kandidaten = [kal.vorherigerArbeitstag(datum), kal.naechsterArbeitstag(datum)]
        .map((neu) => {
          const geaendert =
            feld === 'start'
              ? { ...e, start: neu, ende: e.ende && e.ende < neu ? neu : e.ende }
              : { ...e, ende: neu < e.start ? e.start : neu }
          const p = { ...aktuell, eintraege: aktuell.eintraege.map((x) => (x.id === id ? geaendert : x)) }
          return { neu: geaendert[feld]!, p, k: konflikte(p) }
        })
        .sort((a, b) => a.k - b.k)
      const bester = kandidaten[0]!
      aktuell = bester.p
      anpassungen.push({
        id,
        feld,
        alt: datum,
        neu: bester.neu,
        grund: `${feld === 'start' ? 'Start' : 'Ende'} lag auf ${kal.feiertag(datum) ?? 'einem Wochenende'}`,
      })
    }
  }
  return { plan: aktuell, anpassungen }
}

/**
 * Verschiebt einen Plan um ganze Wochen so, dass der Stichtag vonStichtag auf heute oder kurz danach fällt
 * (höchstens 6 Tage später), und rundet danach auf Arbeitstage.
 */
export function planAbHeute(plan: Plan, vonStichtag: IsoDatum, heute: IsoDatum) {
  const wochen = Math.floor(tageZwischen(heute, vonStichtag) / 7)
  const tage = -wochen * 7
  const gerundet = aufArbeitstageRunden(verschiebePlan(plan, tage), heute)
  return { ...gerundet, tage }
}
