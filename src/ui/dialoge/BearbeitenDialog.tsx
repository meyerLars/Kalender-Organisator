import { useEffect, useRef, useState } from 'react'
import { entferneAbhaengigkeit, fuegeEintragHinzu, aktualisiereEintrag, leererEintrag } from '../../engine/bearbeiten.ts'
import { besterTag, type BesterTagErgebnis } from '../../engine/besterTag.ts'
import { kalenderFuer } from '../../engine/fenster.ts'
import { fuegeAbhaengigkeitHinzu } from '../../engine/graph.ts'
import type { Abhaengigkeit, AbstandEinheit, Eintrag, EintragArt, IsoDatum, Plan } from '../../engine/typen.ts'
import { Vorschlaege } from './Vorschlaege.tsx'

export interface Verbindung {
  id: string
  wert: number
  einheit: AbstandEinheit
}

export type DialogModus =
  | { art: 'bearbeiten'; id: string }
  | {
      art: 'neu'
      vorlage?: { eintrag: Partial<Eintrag>; vorgaenger: Verbindung[]; nachfolger: Verbindung[]; vorschlagen?: boolean }
    }

export type Speichern =
  | { art: 'direkt'; plan: Plan; beschreibung: string }
  | { art: 'verschieben'; basis: Plan; id: string; neuerStart: IsoDatum; beschreibung: string }

interface Props {
  plan: Plan
  heute: IsoDatum
  modus: DialogModus
  onSpeichern: (s: Speichern) => void
  onLoeschen: (id: string) => void
  onAbbrechen: () => void
}

const ARTEN: [EintragArt, string][] = [
  ['aufgabe', 'Aufgabe'],
  ['sitzung', 'Sitzung'],
  ['freigabe', 'Freigabe'],
  ['frist', 'Frist'],
]

/** Plan ohne die Abhängigkeiten des Eintrags, dann die Verbindungen aus dem Dialog. */
function mitVerbindungen(plan: Plan, id: string, vor: Verbindung[], nach: Verbindung[]): { plan: Plan } | { fehler: string } {
  let p = plan
  for (const a of plan.abhaengigkeiten) if (a.von === id || a.nach === id) p = entferneAbhaengigkeit(p, a.von, a.nach)
  const quelle = (von: string, zu: string) =>
    plan.abhaengigkeiten.find((a) => a.von === von && a.nach === zu)?.quelle ?? 'bestaetigt'
  const neue: Abhaengigkeit[] = [
    ...vor.map((v) => ({ von: v.id, nach: id, mindestabstand: { wert: v.wert, einheit: v.einheit }, quelle: quelle(v.id, id) })),
    ...nach.map((n) => ({ von: id, nach: n.id, mindestabstand: { wert: n.wert, einheit: n.einheit }, quelle: quelle(id, n.id) })),
  ]
  for (const a of neue) {
    if (!a.von || !a.nach) return { fehler: 'Bitte bei jeder Abhängigkeit einen Eintrag wählen.' }
    const r = fuegeAbhaengigkeitHinzu(p, a)
    if (!r.ok) return { fehler: r.fehler }
    p = r.plan
  }
  return { plan: p }
}

export function BearbeitenDialog({ plan, heute, modus, onSpeichern, onLoeschen, onAbbrechen }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const original = modus.art === 'bearbeiten' ? plan.eintraege.find((e) => e.id === modus.id)! : null

  const [entwurf, setEntwurf] = useState<Eintrag>(() => {
    if (original) return original
    const vorlage = modus.art === 'neu' ? modus.vorlage?.eintrag : undefined
    const gremiumId = vorlage?.gremiumId ?? plan.gremien.find((g) => g.istZiel)?.id ?? plan.gremien[0]!.id
    return { ...leererEintrag(plan, gremiumId, heute), ...vorlage }
  })
  const [vorgaenger, setVorgaenger] = useState<Verbindung[]>(() =>
    original
      ? plan.abhaengigkeiten.filter((a) => a.nach === original.id).map((a) => ({ id: a.von, ...a.mindestabstand }))
      : modus.art === 'neu' ? (modus.vorlage?.vorgaenger ?? []) : [],
  )
  const [nachfolger, setNachfolger] = useState<Verbindung[]>(() =>
    original
      ? plan.abhaengigkeiten.filter((a) => a.von === original.id).map((a) => ({ id: a.nach, ...a.mindestabstand }))
      : modus.art === 'neu' ? (modus.vorlage?.nachfolger ?? []) : [],
  )
  const [fehler, setFehler] = useState<string | null>(null)
  const [vorschlag, setVorschlag] = useState<BesterTagErgebnis | null>(null)

  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    if (modus.art === 'neu' && modus.vorlage?.vorschlagen) vorschlagen()
    // nur beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setze = <K extends keyof Eintrag>(k: K, v: Eintrag[K]) => setEntwurf((e) => ({ ...e, [k]: v }))

  function vorschlagen() {
    setFehler(null)
    try {
      const basis = plan.eintraege.some((e) => e.id === entwurf.id) ? plan : { ...plan, eintraege: [...plan.eintraege, entwurf] }
      const r = mitVerbindungen(basis, entwurf.id, vorgaenger, nachfolger)
      if ('fehler' in r) return setFehler(r.fehler)
      setVorschlag(besterTag(r.plan, { eintrag: entwurf, altesDatum: original?.start }, heute))
    } catch (e) {
      setFehler((e as Error).message)
    }
  }

  function speichern() {
    setFehler(null)
    const titel = entwurf.titel.trim()
    const e: Eintrag = { ...entwurf, titel }
    if (!original) {
      const deps = mitVerbindungen({ ...plan, eintraege: [...plan.eintraege, e] }, e.id, vorgaenger, nachfolger)
      if ('fehler' in deps) return setFehler(deps.fehler)
      const r = fuegeEintragHinzu(plan, e, deps.plan.abhaengigkeiten.filter((a) => a.von === e.id || a.nach === e.id))
      if (!r.ok) return setFehler(r.fehler)
      return onSpeichern({ art: 'direkt', plan: r.plan, beschreibung: `Neuer Eintrag ${e.id} „${titel}“` })
    }
    const deps = mitVerbindungen(plan, e.id, vorgaenger, nachfolger)
    if ('fehler' in deps) return setFehler(deps.fehler)
    if (e.start !== original.start) {
      // Erst alle anderen Felder übernehmen, dann den Start mit Kaskade verschieben
      const kal = kalenderFuer(plan)
      const dauer = e.ende ? kal.arbeitstageZwischen(e.start, e.ende) : 0
      const basisEintrag = { ...e, start: original.start, ende: e.ende ? kal.addArbeitstage(original.start, dauer) : null }
      const r = aktualisiereEintrag(deps.plan, basisEintrag)
      if (!r.ok) return setFehler(r.fehler)
      return onSpeichern({ art: 'verschieben', basis: r.plan, id: e.id, neuerStart: e.start, beschreibung: `${e.id} bearbeitet` })
    }
    const r = aktualisiereEintrag(deps.plan, e)
    if (!r.ok) return setFehler(r.fehler)
    onSpeichern({ art: 'direkt', plan: r.plan, beschreibung: `${e.id} bearbeitet` })
  }

  const andere = plan.eintraege.filter((x) => x.id !== entwurf.id)
  const verbindungen = (titel: string, liste: Verbindung[], setListe: (v: Verbindung[]) => void) => (
    <fieldset className="verbindungen">
      <legend>{titel}</legend>
      {liste.map((v, i) => (
        <div key={i} className="verbindung">
          <select
            aria-label={`${titel}: Eintrag`}
            value={v.id}
            onChange={(ev) => setListe(liste.map((x, j) => (j === i ? { ...x, id: ev.target.value } : x)))}
          >
            <option value="">– wählen –</option>
            {andere.map((x) => (
              <option key={x.id} value={x.id}>
                {x.id} {x.titel}
              </option>
            ))}
          </select>
          <input
            aria-label="Mindestabstand"
            type="number"
            min={0}
            value={v.wert}
            onChange={(ev) => setListe(liste.map((x, j) => (j === i ? { ...x, wert: Math.max(0, Number(ev.target.value)) } : x)))}
          />
          <select
            aria-label="Einheit"
            value={v.einheit}
            onChange={(ev) => setListe(liste.map((x, j) => (j === i ? { ...x, einheit: ev.target.value as AbstandEinheit } : x)))}
          >
            <option value="arbeitstage">Arbeitstage</option>
            <option value="kalendertage">Kalendertage</option>
          </select>
          <button type="button" aria-label="entfernen" onClick={() => setListe(liste.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        className="klein"
        onClick={() => setListe([...liste, { id: '', ...plan.einstellungen.standardMindestabstand }])}
      >
        + hinzufügen
      </button>
    </fieldset>
  )

  return (
    <dialog ref={ref} className="dialog bearbeiten" onCancel={onAbbrechen} aria-labelledby="dialog-titel">
      <form
        method="dialog"
        onSubmit={(ev) => {
          ev.preventDefault()
          speichern()
        }}
      >
        <h2 id="dialog-titel">{original ? `${original.id} bearbeiten` : `Neuer Eintrag ${entwurf.id}`}</h2>

        <div className="felder">
          <label className="breit">
            Titel
            <input required value={entwurf.titel} onChange={(e) => setze('titel', e.target.value)} />
          </label>
          <label>
            Gremium
            <select
              value={entwurf.gremiumId}
              onChange={(e) => setze('gremiumId', e.target.value)}
              disabled={!!original}
              title={original ? 'Das Gremium bestimmt die ID und lässt sich nachträglich nicht ändern.' : undefined}
            >
              {plan.gremien.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Art
            <select value={entwurf.art} onChange={(e) => setze('art', e.target.value as EintragArt)}>
              {ARTEN.map(([w, t]) => (
                <option key={w} value={w}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            Start
            <input type="date" required value={entwurf.start} onChange={(e) => e.target.value && setze('start', e.target.value)} />
          </label>
          <label>
            Ende (leer = eintägig)
            <input type="date" value={entwurf.ende ?? ''} min={entwurf.start} onChange={(e) => setze('ende', e.target.value || null)} />
          </label>
          <label>
            Uhrzeit (nur Anzeige)
            <input value={entwurf.uhrzeit ?? ''} placeholder="z. B. 14:00" onChange={(e) => setze('uhrzeit', e.target.value || null)} />
          </label>
          <label>
            Slot-Serie
            <select value={entwurf.slot ?? ''} onChange={(e) => setze('slot', e.target.value || null)}>
              <option value="">keine</option>
              {plan.slotSerien.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Unterlage
            <select value={entwurf.unterlageId ?? ''} onChange={(e) => setze('unterlageId', e.target.value || null)}>
              <option value="">keine</option>
              {plan.unterlagen.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.titel}
                </option>
              ))}
            </select>
          </label>
          <label>
            Station
            <input value={entwurf.station ?? ''} onChange={(e) => setze('station', e.target.value || null)} />
          </label>
          <fieldset className="beteiligte">
            <legend>Beteiligte</legend>
            {plan.personen.map((p) => (
              <label key={p.id}>
                <input
                  type="checkbox"
                  checked={entwurf.beteiligte.includes(p.id)}
                  onChange={(e) =>
                    setze('beteiligte', e.target.checked ? [...entwurf.beteiligte, p.id] : entwurf.beteiligte.filter((x) => x !== p.id))
                  }
                />{' '}
                {p.name} <span className="tipp">({p.rolle})</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="schalter">
            <legend>Eigenschaften</legend>
            <label>
              <input type="checkbox" checked={entwurf.fix} onChange={(e) => setze('fix', e.target.checked)} /> fest (wird nie automatisch verschoben)
            </label>
            <label>
              <input type="checkbox" checked={entwurf.erledigt} onChange={(e) => setze('erledigt', e.target.checked)} /> erledigt
            </label>
          </fieldset>
          <label className="breit">
            Notiz
            <textarea rows={2} value={entwurf.notiz ?? ''} onChange={(e) => setze('notiz', e.target.value || null)} />
          </label>
        </div>

        <div className="zweispaltig">
          {verbindungen('Vorgänger (muss vorher passieren)', vorgaenger, setVorgaenger)}
          {verbindungen('Nachfolger (kommt danach)', nachfolger, setNachfolger)}
        </div>

        <div className="vorschlag-bereich">
          <button type="button" onClick={vorschlagen}>
            Besten Tag vorschlagen
          </button>
          {vorschlag && (
            <Vorschlaege
              ergebnis={vorschlag}
              wahlText="übernehmen"
              onWahl={(s) => {
                const kal = kalenderFuer(plan)
                const dauer = entwurf.ende ? kal.arbeitstageZwischen(entwurf.start, entwurf.ende) : 0
                setEntwurf((e) => ({ ...e, start: s, ende: e.ende ? kal.addArbeitstage(s, dauer) : null }))
              }}
            />
          )}
        </div>

        {fehler && (
          <p className="meldung fehler" role="alert">
            {fehler}
          </p>
        )}

        <div className="aktionen">
          {original && (
            <button type="button" className="gefahr" onClick={() => onLoeschen(original.id)}>
              Löschen
            </button>
          )}
          <span className="abstand" />
          <button type="button" onClick={onAbbrechen}>
            Abbrechen
          </button>
          <button type="submit" className="primaer">
            {original && entwurf.start !== original.start ? 'Weiter zur Vorschau' : 'Speichern'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
