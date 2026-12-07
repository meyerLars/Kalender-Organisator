// Konflikte und Warnungen mit deutschem Klartext (ANFORDERUNGEN 4.4).

import { formatiereDatum } from './datum.ts'
import { berechneAuslastung, belegteTage } from './auslastung.ts'
import { berechneFenster, endeVon, fruehesterStartNach, kalenderFuer, type Fenster } from './fenster.ts'
import type { Kalender } from './kalender.ts'
import type { Abstand, Eintrag, IsoDatum, Plan } from './typen.ts'

export type KonfliktTyp = 'ABHAENGIGKEIT' | 'FIX_VERLETZT' | 'ABWESENHEIT' | 'KEIN_ARBEITSTAG'
export type WarnungTyp = 'UEBERLAST_TAG' | 'UEBERLAST_PERSON' | 'SLOT' | 'PUFFER_KNAPP'

export interface Befund {
  typ: KonfliktTyp | WarnungTyp
  stufe: 'konflikt' | 'warnung'
  /** betroffene Einträge */
  eintragIds: string[]
  /** Klartext für die Oberfläche */
  text: string
  datum?: IsoDatum
  personId?: string
  /** Anzahl Einträge bei Überlast */
  anzahl?: number
  /** nur UEBERLAST_TAG */
  ampel?: 'gelb' | 'rot'
}

export interface Analyse {
  fenster: Map<string, Fenster>
  konflikte: Befund[]
  warnungen: Befund[]
}

const d = formatiereDatum

function abstandText(a: Abstand): string {
  const einheit = a.einheit === 'arbeitstage' ? 'Arbeitstag' : 'Kalendertag'
  return `${a.wert} ${einheit}${a.wert === 1 ? '' : 'e'}`
}

function name(e: Eintrag): string {
  return `${e.id} „${e.titel}“`
}

function tagText(kal: Kalender, datum: IsoDatum): string {
  const feiertag = kal.feiertag(datum)
  if (feiertag) return `${d(datum)} ist ein Feiertag (${feiertag})`
  return `${d(datum)} ist kein Arbeitstag`
}

function sortiere(befunde: Befund[]): Befund[] {
  return befunde.sort(
    (a, b) =>
      (a.datum ?? '').localeCompare(b.datum ?? '') ||
      a.typ.localeCompare(b.typ) ||
      (a.eintragIds[0] ?? '').localeCompare(b.eintragIds[0] ?? ''),
  )
}

/**
 * Prüft den Plan. heute ist ein Parameter (nie Date.now() in der Engine):
 * Für vergangene Tage und erledigte Einträge gibt es keine Warnungen.
 */
export function analysiere(plan: Plan, heute: IsoDatum): Analyse {
  const kal = kalenderFuer(plan)
  const fenster = berechneFenster(plan)
  const eintrag = new Map(plan.eintraege.map((e) => [e.id, e]))
  const person = new Map(plan.personen.map((p) => [p.id, p]))
  const e = plan.einstellungen
  const konflikte: Befund[] = []
  const warnungen: Befund[] = []

  // Abhängigkeiten
  for (const a of plan.abhaengigkeiten) {
    const von = eintrag.get(a.von)!
    const nach = eintrag.get(a.nach)!
    const fruehest = fruehesterStartNach(endeVon(von), a.mindestabstand, kal)
    if (nach.start >= fruehest) continue
    const fest = fenster.get(nach.id)!.fest
    konflikte.push({
      typ: fest ? 'FIX_VERLETZT' : 'ABHAENGIGKEIT',
      stufe: 'konflikt',
      eintragIds: [von.id, nach.id],
      datum: nach.start,
      text: fest
        ? `${name(nach)} ist fest am ${d(nach.start)}, müsste aber frühestens am ${d(fruehest)} liegen (${abstandText(a.mindestabstand)} nach ${von.id} am ${d(endeVon(von))}).`
        : `${name(nach)} liegt am ${d(nach.start)}, darf aber frühestens am ${d(fruehest)} starten (${abstandText(a.mindestabstand)} nach ${von.id} am ${d(endeVon(von))}).`,
    })
  }

  for (const x of plan.eintraege) {
    // Kein Arbeitstag
    const tage = x.ende && x.ende !== x.start ? [x.start, x.ende] : [x.start]
    for (const t of tage) {
      if (kal.istArbeitstag(t)) continue
      konflikte.push({
        typ: 'KEIN_ARBEITSTAG',
        stufe: 'konflikt',
        eintragIds: [x.id],
        datum: t,
        text: `${name(x)}: ${t === x.start ? 'Start' : 'Ende'} am ${tagText(kal, t)}.`,
      })
    }

    // Abwesenheit
    const belegt = belegteTage(x, kal)
    for (const p of x.beteiligte) {
      const abwesend = belegt.filter((t) =>
        plan.abwesenheiten.some((a) => a.personId === p && a.von <= t && t <= a.bis),
      )
      if (abwesend.length === 0) continue
      const grund = plan.abwesenheiten.find((a) => a.personId === p && a.von <= abwesend[0]! && abwesend[0]! <= a.bis)
      konflikte.push({
        typ: 'ABWESENHEIT',
        stufe: 'konflikt',
        eintragIds: [x.id],
        datum: abwesend[0],
        personId: p,
        text: `${person.get(p)?.name ?? p} ist am ${abwesend.map(d).join(', ')} abwesend${grund ? ` (${grund.grund})` : ''}, aber an ${name(x)} beteiligt.`,
      })
    }

    // Slot
    if (x.slot) {
      const serie = plan.slotSerien.find((s) => s.id === x.slot)
      if (serie && !serie.termineBekannt.includes(x.start) && !x.erledigt && x.start >= heute) {
        warnungen.push({
          typ: 'SLOT',
          stufe: 'warnung',
          eintragIds: [x.id],
          datum: x.start,
          text: `${name(x)} liegt am ${d(x.start)}, das ist kein bekannter Termin der ${serie.name}${
            serie.termineBekannt.length ? ` (bekannt: ${serie.termineBekannt.map(d).join(', ')})` : ''
          }.`,
        })
      }
    }

    // Puffer
    const f = fenster.get(x.id)!
    if (!f.fest && f.puffer !== null && f.spaetest && f.puffer >= 0 && f.puffer < e.mindestPufferArbeitstage && endeVon(x) >= heute) {
      warnungen.push({
        typ: 'PUFFER_KNAPP',
        stufe: 'warnung',
        eintragIds: [x.id],
        datum: x.start,
        text: `${name(x)} hat nur ${f.puffer} Arbeitstag${f.puffer === 1 ? '' : 'e'} Puffer (spätester Start ${d(f.spaetest)}, Mindestpuffer ${e.mindestPufferArbeitstage}).`,
      })
    }
  }

  // Überlast je Tag und je Person
  const last = berechneAuslastung(plan, kal)
  for (const [tag, ids] of last.proTag) {
    if (tag < heute || ids.length < e.warnSchwelleProTag) continue
    const rot = ids.length >= e.maxEintraegeProTag
    warnungen.push({
      typ: 'UEBERLAST_TAG',
      stufe: 'warnung',
      eintragIds: ids,
      datum: tag,
      anzahl: ids.length,
      ampel: rot ? 'rot' : 'gelb',
      text: `${d(tag)}: ${ids.length} Einträge an einem Tag (${rot ? `Grenze ${e.maxEintraegeProTag}` : `Warnschwelle ${e.warnSchwelleProTag}`}).`,
    })
  }
  for (const [p, tage] of last.proPersonUndTag) {
    for (const [tag, ids] of tage) {
      if (tag < heute || ids.length <= e.maxEintraegeProPersonUndTag) continue
      warnungen.push({
        typ: 'UEBERLAST_PERSON',
        stufe: 'warnung',
        eintragIds: ids,
        datum: tag,
        personId: p,
        anzahl: ids.length,
        text: `${person.get(p)?.name ?? p} hat am ${d(tag)} ${ids.length} Einträge (höchstens ${e.maxEintraegeProPersonUndTag}): ${ids.join(', ')}.`,
      })
    }
  }

  return { fenster, konflikte: sortiere(konflikte), warnungen: sortiere(warnungen) }
}
