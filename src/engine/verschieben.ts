// Verschieben mit Kaskade nach „minimaler Änderung“ (ANFORDERUNGEN 4.5).

import { formatiereDatum } from './datum.ts'
import { besterTag } from './besterTag.ts'
import { berechneFenster, dauerArbeitstage, istFest, kalenderFuer, spaetestesEndeVor } from './fenster.ts'
import { nachfolger, topologischeReihenfolge, vorgaenger } from './graph.ts'
import { analysiere, type Befund } from './konflikte.ts'
import type { Eintrag, IsoDatum, Plan } from './typen.ts'

export interface Aenderung {
  id: string
  /** bisheriger Start */
  alt: IsoDatum
  /** neuer Start */
  neu: IsoDatum
  grund: string
}

export interface VerschiebeErgebnis {
  /** neuer Plan; das Original bleibt unverändert */
  plan: Plan
  aenderungen: Aenderung[]
  konflikte: Befund[]
  warnungen: Befund[]
}

const d = formatiereDatum

function erreichbar(plan: Plan, start: string, richtung: 'vor' | 'zurueck'): Set<string> {
  const gefunden = new Set<string>()
  const offen = [start]
  while (offen.length) {
    const id = offen.pop()!
    const kanten = richtung === 'vor' ? nachfolger(plan, id).map((a) => a.nach) : vorgaenger(plan, id).map((a) => a.von)
    for (const k of kanten) {
      if (gefunden.has(k)) continue
      gefunden.add(k)
      offen.push(k)
    }
  }
  return gefunden
}

function setzeStart(plan: Plan, id: string, start: IsoDatum): Plan {
  const kal = kalenderFuer(plan)
  return {
    ...plan,
    eintraege: plan.eintraege.map((e) => {
      if (e.id !== id) return e
      const dauer = dauerArbeitstage(e, kal)
      return { ...e, start, ende: e.ende === null ? null : kal.addArbeitstage(start, dauer) }
    }),
  }
}

/**
 * Verschiebt einen Eintrag und zieht abhängige Einträge minimal nach.
 * Nachfolger bewegen sich nur nach hinten, Vorgänger nur nach vorne, jeder höchstens einmal.
 * Feste Einträge bewegen sich nie; verletzte Abhängigkeiten erscheinen dann als Konflikt.
 */
export function verschiebe(plan: Plan, eintragId: string, neuerStart: IsoDatum, heute: IsoDatum): VerschiebeErgebnis {
  const x = plan.eintraege.find((e) => e.id === eintragId)
  if (!x) throw new Error(`Eintrag „${eintragId}“ gibt es nicht.`)
  const kal = kalenderFuer(plan)

  let aktuell = setzeStart(plan, eintragId, neuerStart)
  const aenderungen: Aenderung[] = []
  if (neuerStart !== x.start) {
    aenderungen.push({
      id: x.id,
      alt: x.start,
      neu: neuerStart,
      grund: `Manuell von ${d(x.start)} auf ${d(neuerStart)} verschoben${istFest(plan, x) ? ' (fester Eintrag)' : ''}.`,
    })
  }
  const bewegt = new Set([eintragId])
  const reihenfolge = topologischeReihenfolge(plan)
  const finde = (id: string): Eintrag => aktuell.eintraege.find((e) => e.id === id)!

  function setze(e: Eintrag, ziel: IsoDatum, grund: string) {
    aktuell = setzeStart(aktuell, e.id, ziel)
    aenderungen.push({ id: e.id, alt: e.start, neu: ziel, grund })
    bewegt.add(e.id)
  }

  if (neuerStart > x.start) {
    // Vorwärts: Nachfolger, die jetzt vor ihrem frühesten Start liegen, nach hinten ziehen
    const betroffen = erreichbar(plan, eintragId, 'vor')
    for (const id of reihenfolge) {
      if (!betroffen.has(id) || bewegt.has(id)) continue
      const e = finde(id)
      const f = berechneFenster(aktuell).get(id)!
      if (f.fest || f.fruehest === null || e.start >= f.fruehest) continue
      if (f.spaetest !== null && f.fruehest > f.spaetest) {
        setze(e, f.fruehest, `Muss frühestens am ${d(f.fruehest)} starten, spätestens aber am ${d(f.spaetest)}: Fenster leer, auf frühest gesetzt (Konflikt).`)
        continue
      }
      const v = besterTag(aktuell, { eintrag: e, altesDatum: e.start, fenster: { fruehest: f.fruehest, spaetest: f.spaetest } }, heute)
      const bester = v.vorschlaege[0]
      if (bester) setze(e, bester.start, `Muss frühestens am ${d(f.fruehest)} starten; bester Tag im Fenster (${bester.begruendung}).`)
      else setze(e, f.fruehest, `Muss frühestens am ${d(f.fruehest)} starten; kein Tag im Fenster ohne Ausschluss, auf frühest gesetzt. ${v.meldung ?? ''}`.trim())
    }
  } else if (neuerStart < x.start) {
    // Rückwärts: Vorgänger, die jetzt zu spät enden, nach vorne ziehen
    const betroffen = erreichbar(plan, eintragId, 'zurueck')
    for (const id of [...reihenfolge].reverse()) {
      if (!betroffen.has(id) || bewegt.has(id)) continue
      const e = finde(id)
      const f = berechneFenster(aktuell).get(id)!
      if (f.fest) continue
      const grenzen = nachfolger(aktuell, id).map((a) => spaetestesEndeVor(finde(a.nach).start, a.mindestabstand, kal))
      if (grenzen.length === 0) continue
      const spaetestEnde = grenzen.reduce((m, s) => (s < m ? s : m))
      const spaetest = kal.addArbeitstage(spaetestEnde, -dauerArbeitstage(e, kal))
      if (e.start <= spaetest) continue
      if (f.fruehest !== null && f.fruehest > spaetest) {
        setze(e, spaetest, `Muss spätestens am ${d(spaetest)} starten, frühestens aber am ${d(f.fruehest)}: Fenster leer, auf spätest gesetzt (Konflikt).`)
        continue
      }
      const v = besterTag(aktuell, { eintrag: e, altesDatum: e.start, fenster: { fruehest: f.fruehest, spaetest } }, heute)
      const bester = v.vorschlaege[0]
      if (bester) setze(e, bester.start, `Muss spätestens am ${d(spaetest)} starten; bester Tag im Fenster (${bester.begruendung}).`)
      else setze(e, spaetest, `Muss spätestens am ${d(spaetest)} starten; kein Tag im Fenster ohne Ausschluss, auf spätest gesetzt. ${v.meldung ?? ''}`.trim())
    }
  }

  const { konflikte, warnungen } = analysiere(aktuell, heute)
  return { plan: aktuell, aenderungen, konflikte, warnungen }
}
