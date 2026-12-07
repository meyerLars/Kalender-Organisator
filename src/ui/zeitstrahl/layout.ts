// Reine Layout-Berechnung für den Zeitstrahl (ohne React), damit sie testbar ist.

import { addTage, maxDatum, minDatum, tageZwischen } from '../../engine/datum.ts'
import type { IsoDatum, Plan } from '../../engine/typen.ts'

export const TAG = 28
export const KOPF = 46
export const ZEILE = 26
export const SPUR_RAND = 8

export type Modus = 'gremium' | 'eintrag'

export interface Spur {
  key: string
  titel: string
  farbe: string
  y: number
  hoehe: number
}

export interface Element {
  id: string
  /** linke Kante (px) */
  x: number
  /** Mittellinie der Zeile (px) */
  y: number
  breite: number
  form: 'raute' | 'balken' | 'punkt'
  farbe: string
  label: string
}

export interface Abwesenheitsbalken {
  key: string
  x: number
  y: number
  breite: number
  label: string
}

export interface Layout {
  von: IsoDatum
  bis: IsoDatum
  tage: number
  breite: number
  hoehe: number
  spuren: Spur[]
  elemente: Element[]
  abwesenheiten: Abwesenheitsbalken[]
}

export function xVon(layout: Pick<Layout, 'von'>, datum: IsoDatum): number {
  return tageZwischen(layout.von, datum) * TAG
}

/** Breite eines Labels, grob geschätzt (reicht für die Stapelung). */
function labelBreite(text: string): number {
  return text.length * 6.6 + 8
}

/** Verteilt Elemente auf möglichst wenige Zeilen, ohne dass sich Element + Label überlappen. */
function stapeln<T extends { x: number; breite: number; label: string }>(elemente: T[]): (T & { zeile: number })[] {
  const zeilenEnde: number[] = []
  return [...elemente]
    .sort((a, b) => a.x - b.x)
    .map((e) => {
      const rechts = e.x + e.breite + labelBreite(e.label)
      let zeile = zeilenEnde.findIndex((ende) => ende <= e.x)
      if (zeile === -1) zeile = zeilenEnde.length
      zeilenEnde[zeile] = rechts
      return { ...e, zeile }
    })
}

export function berechneLayout(plan: Plan, modus: Modus): Layout {
  const daten = [
    ...plan.eintraege.flatMap((e) => [e.start, e.ende ?? e.start]),
    ...plan.abwesenheiten.flatMap((a) => [a.von, a.bis]),
  ]
  const erstes = daten.reduce(minDatum, daten[0] ?? '2027-01-01')
  const letztes = daten.reduce(maxDatum, daten[0] ?? '2027-01-01')
  const von = addTage(erstes, -3)
  const bis = addTage(letztes, 4)
  const basis = { von }
  const tage = tageZwischen(von, bis) + 1
  const farbe = new Map(plan.gremien.map((g) => [g.id, g.farbe]))

  const roh = plan.eintraege.map((e) => {
    const x = xVon(basis, e.start)
    const zeitraum = e.ende !== null && e.ende !== e.start
    return {
      id: e.id,
      x: x + (zeitraum ? 2 : 4),
      breite: zeitraum ? (tageZwischen(e.start, e.ende!) + 1) * TAG - 4 : TAG - 8,
      form: (e.art === 'sitzung' ? 'raute' : zeitraum ? 'balken' : 'punkt') as Element['form'],
      farbe: farbe.get(e.gremiumId) ?? '#888888',
      label: e.id,
      gremiumId: e.gremiumId,
      start: e.start,
    }
  })

  const spuren: Spur[] = []
  const elemente: Element[] = []
  let y = KOPF

  // Spur für Abwesenheiten
  const abw = stapeln(
    plan.abwesenheiten.map((a, i) => {
      const name = plan.personen.find((p) => p.id === a.personId)?.name ?? a.personId
      return {
        key: `abw-${i}`,
        x: xVon(basis, a.von),
        breite: (tageZwischen(a.von, a.bis) + 1) * TAG,
        label: `${name} · ${a.grund}`,
      }
    }),
  )
  const abwesenheiten: Abwesenheitsbalken[] = []
  if (abw.length) {
    const zeilen = Math.max(...abw.map((a) => a.zeile)) + 1
    spuren.push({ key: 'abwesenheiten', titel: 'Abwesenheiten', farbe: '#8c959f', y, hoehe: zeilen * ZEILE + 2 * SPUR_RAND })
    for (const a of abw) abwesenheiten.push({ ...a, y: y + SPUR_RAND + a.zeile * ZEILE + ZEILE / 2 })
    y += zeilen * ZEILE + 2 * SPUR_RAND
  }

  if (modus === 'gremium') {
    for (const g of plan.gremien) {
      const gestapelt = stapeln(roh.filter((r) => r.gremiumId === g.id))
      const zeilen = Math.max(1, ...gestapelt.map((r) => r.zeile + 1))
      spuren.push({ key: g.id, titel: g.name, farbe: g.farbe, y, hoehe: zeilen * ZEILE + 2 * SPUR_RAND })
      for (const r of gestapelt) elemente.push({ ...r, y: y + SPUR_RAND + r.zeile * ZEILE + ZEILE / 2 })
      y += zeilen * ZEILE + 2 * SPUR_RAND
    }
  } else {
    const sortiert = [...roh].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id))
    for (const r of sortiert) {
      const e = plan.eintraege.find((x) => x.id === r.id)!
      spuren.push({ key: r.id, titel: `${r.id} ${e.titel}`, farbe: r.farbe, y, hoehe: ZEILE })
      elemente.push({ ...r, y: y + ZEILE / 2 })
      y += ZEILE
    }
  }

  return { von, bis, tage, breite: tage * TAG, hoehe: y + SPUR_RAND, spuren, elemente, abwesenheiten }
}
