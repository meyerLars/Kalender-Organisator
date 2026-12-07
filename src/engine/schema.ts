// Prüfung importierter Pläne (ANFORDERUNGEN 3). Unbekannte Felder bleiben erhalten (looseObject),
// damit spätere Versionen nichts verlieren. Meldungen auf Deutsch, mit Pfad.

import { z } from 'zod'
import { de } from 'zod/locales'
import { istIsoDatum } from './datum.ts'
import { findeZyklus } from './graph.ts'
import type { Plan } from './typen.ts'

z.config(de())

const isoDatum = z.string().refine(istIsoDatum, { message: 'Datum im Format JJJJ-MM-TT erwartet' })
const id = z.string().min(1)
const anzahl = z.number().int().nonnegative()

const abstand = z.looseObject({
  wert: anzahl,
  einheit: z.enum(['arbeitstage', 'kalendertage']),
})

const einstellungen = z.looseObject({
  arbeitstage: z
    .array(z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]))
    .min(1),
  bundesland: z.string(),
  feiertageBeruecksichtigen: z.boolean(),
  warnSchwelleProTag: anzahl,
  maxEintraegeProTag: anzahl,
  maxEintraegeProPersonUndTag: anzahl,
  standardMindestabstand: abstand,
  suchHorizontArbeitstage: anzahl,
  mindestPufferArbeitstage: anzahl,
  gewichte: z.looseObject({
    tageslast: z.number(),
    personenlast: z.number(),
    nachbartage: z.number(),
    sitzungstag: z.number(),
    pufferFehlt: z.number(),
    verschiebung: z.number(),
  }),
})

const unterlagenStatus = z.enum([
  'entwurf',
  'final-check',
  'freigabe-ausstehend',
  'freigegeben',
  'versendet',
  'zurueckgewiesen',
])

export const planSchema = z.looseObject({
  schemaVersion: z.literal(1),
  meta: z.looseObject({
    titel: z.string(),
    quelle: z.string().optional(),
    vertraulich: z.boolean().optional(),
    hinweis: z.string().optional(),
  }),
  einstellungen,
  personen: z.array(z.looseObject({ id, name: z.string(), rolle: z.string() })),
  abwesenheiten: z.array(
    z.looseObject({ personId: id, von: isoDatum, bis: isoDatum, grund: z.string() }),
  ),
  slotSerien: z.array(
    z.looseObject({
      id,
      name: z.string(),
      termineBekannt: z.array(isoDatum),
      gepflegt: z.boolean().optional(),
      hinweis: z.string().optional(),
    }),
  ),
  gremien: z.array(
    z.looseObject({
      id,
      name: z.string(),
      farbe: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Farbe als #RRGGBB erwartet'),
      istZiel: z.boolean().optional(),
    }),
  ),
  unterlagen: z.array(
    z.looseObject({
      id,
      gremiumId: id,
      titel: z.string(),
      version: z.string().nullable(),
      status: unterlagenStatus.nullable(),
      ablageLink: z.string().nullable(),
      historie: z.array(
        z.looseObject({
          zeitpunkt: z.string(),
          von: unterlagenStatus.nullable(),
          nach: unterlagenStatus,
          version: z.string().nullable(),
          kommentar: z.string().nullable(),
        }),
      ),
    }),
  ),
  eintraege: z.array(
    z.looseObject({
      id,
      gremiumId: id,
      titel: z.string(),
      art: z.enum(['sitzung', 'aufgabe', 'freigabe', 'frist']),
      start: isoDatum,
      ende: isoDatum.nullable(),
      uhrzeit: z.string().nullable(),
      fix: z.boolean(),
      beteiligte: z.array(id),
      unterlageId: id.nullable(),
      station: z.string().nullable(),
      slot: id.nullable(),
      erledigt: z.boolean(),
      notiz: z.string().nullable(),
    }),
  ),
  abhaengigkeiten: z.array(
    z.looseObject({
      von: id,
      nach: id,
      mindestabstand: abstand,
      quelle: z.enum(['vermutet', 'bestaetigt']),
      hinweis: z.string().optional(),
    }),
  ),
})

// Schema und Typen dürfen nicht auseinanderlaufen: Fehler hier = typen.ts oder Schema anpassen.
type Geprueft = z.infer<typeof planSchema>
const _passtZuTypen: (p: Geprueft) => Plan = (p) => p
void _passtZuTypen

export type PruefErgebnis = { ok: true; plan: Plan } | { ok: false; fehler: string[] }

function doppelte(ids: string[]): string[] {
  return [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))]
}

/** Inhaltliche Prüfungen, die das Schema allein nicht abdeckt (Verweise, Reihenfolge, Zyklen). */
function pruefeVerweise(plan: Plan): string[] {
  const fehler: string[] = []
  const gremien = new Set(plan.gremien.map((g) => g.id))
  const personen = new Set(plan.personen.map((p) => p.id))
  const unterlagen = new Set(plan.unterlagen.map((u) => u.id))
  const serien = new Set(plan.slotSerien.map((s) => s.id))
  const eintraege = new Set(plan.eintraege.map((e) => e.id))

  for (const [art, ids] of [
    ['Gremium', plan.gremien.map((g) => g.id)],
    ['Person', plan.personen.map((p) => p.id)],
    ['Unterlage', plan.unterlagen.map((u) => u.id)],
    ['Slot-Serie', plan.slotSerien.map((s) => s.id)],
    ['Eintrag', plan.eintraege.map((e) => e.id)],
  ] as const) {
    for (const d of doppelte(ids)) fehler.push(`${art} „${d}“ ist doppelt vorhanden.`)
  }

  for (const e of plan.eintraege) {
    if (!gremien.has(e.gremiumId)) fehler.push(`Eintrag ${e.id}: Gremium „${e.gremiumId}“ gibt es nicht.`)
    if (e.unterlageId && !unterlagen.has(e.unterlageId))
      fehler.push(`Eintrag ${e.id}: Unterlage „${e.unterlageId}“ gibt es nicht.`)
    if (e.slot && !serien.has(e.slot)) fehler.push(`Eintrag ${e.id}: Slot-Serie „${e.slot}“ gibt es nicht.`)
    for (const p of e.beteiligte)
      if (!personen.has(p)) fehler.push(`Eintrag ${e.id}: Person „${p}“ gibt es nicht.`)
    if (e.ende !== null && e.ende < e.start) fehler.push(`Eintrag ${e.id}: Ende liegt vor dem Start.`)
  }
  for (const u of plan.unterlagen)
    if (!gremien.has(u.gremiumId)) fehler.push(`Unterlage ${u.id}: Gremium „${u.gremiumId}“ gibt es nicht.`)
  for (const a of plan.abwesenheiten) {
    if (!personen.has(a.personId)) fehler.push(`Abwesenheit: Person „${a.personId}“ gibt es nicht.`)
    if (a.bis < a.von) fehler.push(`Abwesenheit von ${a.personId}: „bis“ liegt vor „von“.`)
  }
  for (const a of plan.abhaengigkeiten) {
    for (const x of [a.von, a.nach])
      if (!eintraege.has(x)) fehler.push(`Abhängigkeit ${a.von} → ${a.nach}: Eintrag „${x}“ gibt es nicht.`)
    if (a.von === a.nach) fehler.push(`Abhängigkeit ${a.von} → ${a.nach}: Eintrag hängt von sich selbst ab.`)
  }

  if (fehler.length === 0) {
    const zyklus = findeZyklus(plan)
    if (zyklus) fehler.push(`Die Abhängigkeiten laufen im Kreis: ${zyklus.join(' → ')}.`)
  }
  return fehler
}

/** Prüft unbekannte Daten (z. B. aus einem Import) und gibt einen gültigen Plan oder deutsche Fehlermeldungen zurück. */
export function pruefePlan(daten: unknown): PruefErgebnis {
  const r = planSchema.safeParse(daten)
  if (!r.success) {
    return {
      ok: false,
      fehler: r.error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)),
    }
  }
  const plan: Plan = r.data
  const fehler = pruefeVerweise(plan)
  return fehler.length ? { ok: false, fehler } : { ok: true, plan }
}
