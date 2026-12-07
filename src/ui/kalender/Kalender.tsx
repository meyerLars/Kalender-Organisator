import { useMemo, useState, type DragEvent } from 'react'
import { addTage, formatiereDatum, tageZwischen, wochentag } from '../../engine/datum.ts'
import { kalenderFuer } from '../../engine/fenster.ts'
import type { Analyse } from '../../engine/konflikte.ts'
import type { Eintrag, IsoDatum, Plan } from '../../engine/typen.ts'
import {
  eintraegeAm,
  monatsRaster,
  schritt,
  titel,
  WOCHENTAG_KURZ,
  wochenTage,
  type KalenderModus,
} from './raster.ts'

interface Props {
  plan: Plan
  analyse: Analyse
  heute: IsoDatum
  markiert: string | null
  onAuswahl: (id: string) => void
  onVerschieben: (id: string, neuerStart: IsoDatum) => void
  onNeu: (datum: IsoDatum) => void
}

const MAX_IM_MONAT = 4
const ART_TEXT: Record<Eintrag['art'], string> = { sitzung: 'Sitzung', aufgabe: 'Aufgabe', freigabe: 'Freigabe', frist: 'Frist' }

export function Kalender({ plan, analyse, heute, markiert, onAuswahl, onVerschieben, onNeu }: Props) {
  const [modus, setModus] = useState<KalenderModus>('monat')
  const [datum, setDatum] = useState<IsoDatum>(heute)
  const [ziel, setZiel] = useState<IsoDatum | null>(null)

  const kal = useMemo(() => kalenderFuer(plan), [plan])
  const gremium = useMemo(() => new Map(plan.gremien.map((g) => [g.id, g])), [plan])
  const person = useMemo(() => new Map(plan.personen.map((p) => [p.id, p])), [plan])
  const mitKonflikt = useMemo(() => new Set(analyse.konflikte.flatMap((k) => k.eintragIds)), [analyse])
  const kritisch = useMemo(() => {
    const m = new Map<IsoDatum, { ampel: 'gelb' | 'rot'; text: string }>()
    for (const w of analyse.warnungen)
      if (w.typ === 'UEBERLAST_TAG' && w.datum && w.ampel) m.set(w.datum, { ampel: w.ampel, text: w.text })
    return m
  }, [analyse])

  const abwesend = (tag: IsoDatum) =>
    plan.abwesenheiten.filter((a) => a.von <= tag && tag <= a.bis).map((a) => `${person.get(a.personId)?.name ?? a.personId} (${a.grund})`)

  // Drag & Drop zwischen Tagen: verschiebt um den Abstand vom gegriffenen Tag zum Zieltag
  function dragStart(ev: DragEvent, e: Eintrag, tag: IsoDatum) {
    ev.dataTransfer.setData('text/plain', JSON.stringify({ id: e.id, tag }))
    ev.dataTransfer.effectAllowed = 'move'
  }
  const dropZiel = (tag: IsoDatum) => ({
    onDragOver: (ev: DragEvent) => {
      ev.preventDefault()
      ev.dataTransfer.dropEffect = 'move'
      if (ziel !== tag) setZiel(tag)
    },
    onDragLeave: () => setZiel((z) => (z === tag ? null : z)),
    onDrop: (ev: DragEvent) => {
      ev.preventDefault()
      setZiel(null)
      try {
        const { id, tag: von } = JSON.parse(ev.dataTransfer.getData('text/plain')) as { id: string; tag: IsoDatum }
        const e = plan.eintraege.find((x) => x.id === id)
        const tage = tageZwischen(von, tag)
        if (e && tage !== 0) onVerschieben(id, addTage(e.start, tage))
      } catch {
        // fremde Drag-Daten ignorieren
      }
    },
  })

  function chip(e: Eintrag, tag: IsoDatum, ausfuehrlich: boolean) {
    const g = gremium.get(e.gremiumId)
    const zeitraum = e.ende !== null && e.ende !== e.start
    return (
      <button
        key={e.id}
        type="button"
        draggable
        onDragStart={(ev) => dragStart(ev, e, tag)}
        onClick={(ev) => {
          ev.stopPropagation()
          onAuswahl(e.id)
        }}
        className={`chip${mitKonflikt.has(e.id) ? ' konflikt' : ''}${markiert === e.id ? ' markiert' : ''}${e.erledigt ? ' erledigt' : ''}`}
        style={{ borderLeftColor: g?.farbe, background: `${g?.farbe ?? '#888888'}1f` }}
        title={`${e.id} · ${e.titel}${zeitraum ? ` · ${formatiereDatum(e.start)}–${formatiereDatum(e.ende!)}` : ''}${e.uhrzeit ? ` · ${e.uhrzeit}` : ''}${e.beteiligte.length ? ` · ${e.beteiligte.join(', ')}` : ''}`}
      >
        {e.art === 'sitzung' && <span aria-hidden="true">◆ </span>}
        {e.uhrzeit && <span className="uhrzeit">{e.uhrzeit} </span>}
        <strong>{e.id}</strong> {e.titel}
        {ausfuehrlich && e.beteiligte.length > 0 && <span className="beteiligte"> · {e.beteiligte.join(', ')}</span>}
        {zeitraum && <span className="zeitraum"> ({formatiereDatum(e.start).slice(0, 6)}–{formatiereDatum(e.ende!).slice(0, 6)})</span>}
      </button>
    )
  }

  function tagKlassen(tag: IsoDatum, imMonat = true) {
    const k = kritisch.get(tag)
    return [
      'kal-tag',
      !kal.istArbeitstag(tag) && 'frei',
      k && `kritisch-${k.ampel}`,
      tag === heute && 'heute',
      !imMonat && 'fremd',
      ziel === tag && 'ziel',
    ]
      .filter(Boolean)
      .join(' ')
  }

  function kopfzeile(tag: IsoDatum, mitWochentag = false) {
    const feiertag = kal.feiertag(tag)
    const k = kritisch.get(tag)
    const abw = abwesend(tag)
    return (
      <div className="kal-kopf">
        <button
          type="button"
          className="tagnummer"
          onClick={() => {
            setDatum(tag)
            setModus('tag')
          }}
          title="Tagesansicht"
        >
          {mitWochentag ? `${WOCHENTAG_KURZ[wochentag(tag)]} ${formatiereDatum(tag).slice(0, 6)}` : Number(tag.slice(8))}
        </button>
        {feiertag && <span className="feiertag">{feiertag}</span>}
        {k && <span className={`last ${k.ampel}`} title={k.text}>{k.ampel === 'rot' ? 'voll' : 'viel'}</span>}
        {abw.length > 0 && <span className="abwesend" title={`Abwesend: ${abw.join(', ')}`}>{abw.map((a) => a.split(' ')[0]).join(', ')} weg</span>}
      </div>
    )
  }

  function monat() {
    const raster = monatsRaster(datum)
    const monatPrefix = datum.slice(0, 7)
    return (
      <div className="kal-monat" role="grid" aria-label={titel('monat', datum)}>
        {[1, 2, 3, 4, 5, 6, 0].map((w) => (
          <div key={w} className="kal-wochentag" role="columnheader">
            {WOCHENTAG_KURZ[w]}
          </div>
        ))}
        {raster.flat().map((tag) => {
          const eintraege = eintraegeAm(plan.eintraege, tag)
          return (
            <div
              key={tag}
              role="gridcell"
              className={tagKlassen(tag, tag.startsWith(monatPrefix))}
              onDoubleClick={() => onNeu(tag)}
              {...dropZiel(tag)}
            >
              {kopfzeile(tag)}
              <div className="kal-eintraege">
                {eintraege.slice(0, MAX_IM_MONAT).map((e) => chip(e, tag, false))}
                {eintraege.length > MAX_IM_MONAT && (
                  <button
                    type="button"
                    className="mehr"
                    onClick={() => {
                      setDatum(tag)
                      setModus('tag')
                    }}
                  >
                    +{eintraege.length - MAX_IM_MONAT} weitere
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  function woche() {
    return (
      <div className="kal-woche">
        {wochenTage(datum).map((tag) => {
          const eintraege = eintraegeAm(plan.eintraege, tag)
          return (
            <div key={tag} className={tagKlassen(tag)} onDoubleClick={() => onNeu(tag)} {...dropZiel(tag)}>
              {kopfzeile(tag, true)}
              <div className="kal-eintraege">
                {eintraege.map((e) => chip(e, tag, true))}
                {eintraege.length === 0 && <span className="leer">–</span>}
              </div>
              <div className="kal-zahl">{eintraege.length} / {plan.einstellungen.maxEintraegeProTag}</div>
            </div>
          )
        })}
      </div>
    )
  }

  function tag() {
    const eintraege = eintraegeAm(plan.eintraege, datum)
    const feiertag = kal.feiertag(datum)
    const abw = abwesend(datum)
    const k = kritisch.get(datum)
    const befunde = (id: string) =>
      // Tages- und Personenlast stehen schon oben
      [...analyse.konflikte, ...analyse.warnungen].filter(
        (b) => b.typ !== 'UEBERLAST_TAG' && b.typ !== 'UEBERLAST_PERSON' && b.eintragIds.includes(id),
      )
    return (
      <div className={`kal-tagesansicht ${ziel === datum ? 'ziel' : ''}`} {...dropZiel(datum)}>
        <ul className="tag-infos">
          <li>
            {kal.istArbeitstag(datum) ? 'Arbeitstag' : feiertag ? `Feiertag: ${feiertag}` : 'Wochenende'} ·{' '}
            {eintraege.length} von höchstens {plan.einstellungen.maxEintraegeProTag} Einträgen
          </li>
          {k && <li className={`last ${k.ampel}`}>{k.text}</li>}
          {abw.length > 0 && <li>Abwesend: {abw.join(', ')}</li>}
          {analyse.warnungen
            .filter((w) => w.typ === 'UEBERLAST_PERSON' && w.datum === datum)
            .map((w) => (
              <li key={w.text} className="last gelb">
                {w.text}
              </li>
            ))}
        </ul>
        {eintraege.length === 0 && <p className="leer">Keine Einträge an diesem Tag.</p>}
        <ol className="tag-liste">
          {eintraege.map((e) => {
            const g = gremium.get(e.gremiumId)
            const f = analyse.fenster.get(e.id)
            return (
              <li key={e.id} style={{ borderLeftColor: g?.farbe }} className={markiert === e.id ? 'markiert' : ''}>
                <div className="tag-zeile">
                  <button type="button" className="link" onClick={() => onAuswahl(e.id)} draggable onDragStart={(ev) => dragStart(ev, e, datum)}>
                    {e.art === 'sitzung' ? '◆ ' : ''}
                    {e.id} · {e.titel}
                  </button>
                  <span className="tipp">
                    {e.uhrzeit ? `${e.uhrzeit} · ` : ''}
                    {ART_TEXT[e.art]} · {g?.name}
                    {e.ende && e.ende !== e.start ? ` · ${formatiereDatum(e.start)}–${formatiereDatum(e.ende)}` : ''}
                  </span>
                </div>
                <div className="tipp">
                  {e.beteiligte.length ? `Beteiligt: ${e.beteiligte.map((p) => person.get(p)?.name ?? p).join(', ')} · ` : ''}
                  {f?.fest
                    ? 'fest'
                    : `Fenster ${f?.fruehest ? formatiereDatum(f.fruehest) : 'offen'} – ${f?.spaetest ? formatiereDatum(f.spaetest) : 'offen'}${f?.puffer != null ? ` · ${f.puffer} AT Puffer` : ''}`}
                  {e.erledigt ? ' · erledigt' : ''}
                </div>
                {befunde(e.id).map((b) => (
                  <div key={b.text} className={b.stufe}>
                    {b.text}
                  </div>
                ))}
              </li>
            )
          })}
        </ol>
        <button type="button" onClick={() => onNeu(datum)}>
          + Neuer Eintrag am {formatiereDatum(datum)}
        </button>
      </div>
    )
  }

  return (
    <section className="kalender" aria-label="Kalender">
      <div className="werkzeuge kal-werkzeuge">
        <div className="segment" role="group" aria-label="Ansicht">
          {(['monat', 'woche', 'tag'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={modus === m} onClick={() => setModus(m)}>
              {m === 'monat' ? 'Monat' : m === 'woche' ? 'Woche' : 'Tag'}
            </button>
          ))}
        </div>
        <div className="blaettern">
          <button type="button" aria-label="zurück" onClick={() => setDatum((d) => schritt(modus, d, -1))}>
            ‹
          </button>
          <button type="button" onClick={() => setDatum(heute)}>
            Heute
          </button>
          <button type="button" aria-label="vor" onClick={() => setDatum((d) => schritt(modus, d, 1))}>
            ›
          </button>
        </div>
        <h2 className="kal-titel">{titel(modus, datum)}</h2>
        <span className="tipp">Doppelklick auf einen Tag legt einen Eintrag an · Ziehen verschiebt (mit Vorschau)</span>
      </div>
      {modus === 'monat' ? monat() : modus === 'woche' ? woche() : tag()}
    </section>
  )
}
