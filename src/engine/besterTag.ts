// Bester Tag für einen Eintrag (ANFORDERUNGEN 4.6): harte Regeln filtern, Bewertung sortiert, Begründung im Klartext.

import { formatiereDatum, tageImBereich } from './datum.ts'
import { berechneAuslastung } from './auslastung.ts'
import { berechneFenster, dauerArbeitstage, kalenderFuer } from './fenster.ts'
import type { Abhaengigkeit, Eintrag, IsoDatum, Plan } from './typen.ts'

export type Komponente = 'tageslast' | 'personenlast' | 'nachbartage' | 'sitzungstag' | 'pufferFehlt' | 'verschiebung'

export type AusschlussGrund =
  | 'KEIN_ARBEITSTAG'
  | 'ABWESEND'
  | 'TAG_VOLL'
  | 'PERSON_VOLL'
  | 'KEIN_SERIENTERMIN'

export interface Vorschlag {
  start: IsoDatum
  ende: IsoDatum | null
  /** kleiner ist besser */
  bewertung: number
  komponenten: Record<Komponente, number>
  begruendung: string
}

export interface Ausschluss {
  grund: AusschlussGrund
  /** Anzahl Tage, die aus diesem Grund rausfallen */
  anzahl: number
  text: string
}

export interface BesterTagErgebnis {
  vorschlaege: Vorschlag[]
  /** durchsuchter Bereich */
  von: IsoDatum
  bis: IsoDatum
  fruehest: IsoDatum | null
  spaetest: IsoDatum | null
  /** häufigste Ausschlussgründe zuerst */
  ausschluesse: Ausschluss[]
  /** nur wenn es keinen Vorschlag gibt: Meldung mit Gründen und Optionen */
  meldung: string | null
}

export interface BesterTagAnfrage {
  /** Eintrag, neu oder schon im Plan (gleiche id) */
  eintrag: Eintrag
  /** zusätzliche Abhängigkeiten, z. B. für einen neuen Eintrag */
  abhaengigkeiten?: Abhaengigkeit[]
  /** bisheriges Datum, für die Komponente verschiebung */
  altesDatum?: IsoDatum
  /** Fenster vorgeben statt berechnen (Kaskade) */
  fenster?: { fruehest: IsoDatum | null; spaetest: IsoDatum | null }
  /** Anzahl Vorschläge, Standard 3 */
  anzahl?: number
}

const AUSSCHLUSS_TEXT: Record<AusschlussGrund, string> = {
  KEIN_ARBEITSTAG: 'kein Arbeitstag oder Feiertag',
  ABWESEND: 'beteiligte Person abwesend',
  TAG_VOLL: 'Tag schon voll',
  PERSON_VOLL: 'beteiligte Person schon ausgelastet',
  KEIN_SERIENTERMIN: 'kein Termin der Slot-Serie',
}

function mehrzahl(n: number, eins: string, viele: string): string {
  return `${n} ${n === 1 ? eins : viele}`
}

export function besterTag(plan: Plan, anfrage: BesterTagAnfrage, heute: IsoDatum): BesterTagErgebnis {
  const x = anfrage.eintrag
  const kal = kalenderFuer(plan)
  const e = plan.einstellungen
  const g = e.gewichte

  // Plan mit dem Eintrag (neu oder ersetzt) und den zusätzlichen Abhängigkeiten
  const mitEintrag: Plan = {
    ...plan,
    eintraege: plan.eintraege.some((y) => y.id === x.id)
      ? plan.eintraege.map((y) => (y.id === x.id ? x : y))
      : [...plan.eintraege, x],
    abhaengigkeiten: [...plan.abhaengigkeiten, ...(anfrage.abhaengigkeiten ?? [])],
  }
  const fenster = anfrage.fenster ?? berechneFenster(mitEintrag, { beweglich: x.id }).get(x.id)!
  const { fruehest, spaetest } = fenster

  // Last ohne den Eintrag selbst
  const ohne: Plan = { ...plan, eintraege: plan.eintraege.filter((y) => y.id !== x.id) }
  const last = berechneAuslastung(ohne, kal)
  const tagLast = (t: IsoDatum) => last.proTag.get(t)?.length ?? 0
  const personLast = (p: string, t: IsoDatum) => last.proPersonUndTag.get(p)?.get(t)?.length ?? 0
  const sitzungen = new Map<IsoDatum, string>()
  for (const y of ohne.eintraege) if (y.art === 'sitzung') sitzungen.set(y.start, y.titel)
  const personName = (p: string) => plan.personen.find((q) => q.id === p)?.name ?? p
  const serie = x.slot ? plan.slotSerien.find((s) => s.id === x.slot) : undefined
  const dauer = dauerArbeitstage(x, kal)

  const von = fruehest && fruehest > heute ? fruehest : heute
  const bis = spaetest ?? kal.addArbeitstage(kal.naechsterArbeitstag(von), e.suchHorizontArbeitstage)

  const gezaehlt = new Map<AusschlussGrund, number>()
  const vorschlaege: Vorschlag[] = []

  for (const start of von <= bis ? tageImBereich(von, bis) : []) {
    const ende = dauer > 0 ? kal.addArbeitstage(start, dauer) : null
    const belegt = ende ? kal.arbeitstageImBereich(start, ende) : [start]

    // Harte Regeln (der erste zutreffende Grund zählt)
    let grund: AusschlussGrund | null = null
    if (!kal.istArbeitstag(start)) grund = 'KEIN_ARBEITSTAG'
    else if (x.beteiligte.some((p) => belegt.some((t) => plan.abwesenheiten.some((a) => a.personId === p && a.von <= t && t <= a.bis))))
      grund = 'ABWESEND'
    else if (belegt.some((t) => tagLast(t) + 1 > e.maxEintraegeProTag)) grund = 'TAG_VOLL'
    else if (x.beteiligte.some((p) => belegt.some((t) => personLast(p, t) + 1 > e.maxEintraegeProPersonUndTag)))
      grund = 'PERSON_VOLL'
    else if (serie?.gepflegt && !serie.termineBekannt.includes(start)) grund = 'KEIN_SERIENTERMIN'
    if (grund) {
      gezaehlt.set(grund, (gezaehlt.get(grund) ?? 0) + 1)
      continue
    }

    // Bewertung
    const letzter = belegt[belegt.length - 1]!
    const davor = kal.addArbeitstage(start, -1)
    const danach = kal.addArbeitstage(letzter, 1)
    const anTag = belegt.reduce((s, t) => s + tagLast(t), 0)
    const proPerson = x.beteiligte.map((p) => [p, belegt.reduce((s, t) => s + personLast(p, t), 0)] as const)
    const nachbarn = tagLast(davor) + tagLast(danach)
    const sitzung = [...belegt, danach].map((t) => sitzungen.get(t)).find(Boolean) ?? null
    const puffer = spaetest ? kal.arbeitstageZwischen(start, spaetest) : null
    const verschoben = anfrage.altesDatum ? Math.abs(kal.arbeitstageZwischen(anfrage.altesDatum, start)) : 0

    const komponenten: Record<Komponente, number> = {
      tageslast: g.tageslast * anTag,
      personenlast: g.personenlast * proPerson.reduce((s, [, n]) => s + n, 0),
      nachbartage: g.nachbartage * nachbarn,
      sitzungstag: sitzung ? g.sitzungstag : 0,
      pufferFehlt: g.pufferFehlt * Math.max(0, e.mindestPufferArbeitstage - (puffer ?? e.mindestPufferArbeitstage)),
      verschiebung: g.verschiebung * verschoben,
    }

    const teile = [
      anTag === 0 ? 'keine anderen Einträge an dem Tag' : `${mehrzahl(anTag, 'Eintrag', 'Einträge')} an dem Tag`,
      ...proPerson.map(([p, n]) => (n === 0 ? `${personName(p)} frei` : `${personName(p)} hat ${mehrzahl(n, 'Eintrag', 'Einträge')}`)),
      ...(nachbarn > 0 ? [`${mehrzahl(nachbarn, 'Eintrag', 'Einträge')} an den Nachbartagen`] : []),
      ...(sitzung ? [`nah an „${sitzung}“`] : []),
      puffer === null ? 'keine späteste Grenze' : `${mehrzahl(puffer, 'Arbeitstag', 'Arbeitstage')} Puffer`,
      ...(verschoben > 0 ? [`${mehrzahl(verschoben, 'Arbeitstag', 'Arbeitstage')} verschoben`] : []),
    ]

    vorschlaege.push({
      start,
      ende,
      bewertung: Object.values(komponenten).reduce((s, n) => s + n, 0),
      komponenten,
      begruendung: teile.join(' · '),
    })
  }

  vorschlaege.sort((a, b) => a.bewertung - b.bewertung || a.start.localeCompare(b.start))
  const ausschluesse = [...gezaehlt]
    .map(([grund, anzahl]) => ({ grund, anzahl, text: `${anzahl}× ${AUSSCHLUSS_TEXT[grund]}` }))
    .sort((a, b) => b.anzahl - a.anzahl)

  let meldung: string | null = null
  if (vorschlaege.length === 0) {
    const bereich = von <= bis ? `zwischen ${formatiereDatum(von)} und ${formatiereDatum(bis)}` : `(Fenster leer: frühestens ${formatiereDatum(von)}, spätestens ${formatiereDatum(bis)})`
    meldung =
      `Kein passender Tag ${bereich}.` +
      (ausschluesse.length ? ` Ausgeschlossen: ${ausschluesse.map((a) => a.text).join(', ')}.` : '') +
      ' Möglich: Limit um 1 erhöhen oder das Fenster verlassen (erzeugt einen Konflikt).'
  }

  return {
    vorschlaege: vorschlaege.slice(0, anfrage.anzahl ?? 3),
    von,
    bis,
    fruehest,
    spaetest,
    ausschluesse,
    meldung,
  }
}
