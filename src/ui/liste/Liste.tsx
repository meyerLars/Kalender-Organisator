import { useMemo, useState } from 'react'
import { formatiereDatum } from '../../engine/datum.ts'
import type { Analyse } from '../../engine/konflikte.ts'
import type { Plan } from '../../engine/typen.ts'

type Spalte = 'start' | 'id' | 'puffer' | 'gremium'
type StatusFilter = 'alle' | 'offen' | 'erledigt' | 'konflikt' | 'warnung'

interface Props {
  plan: Plan
  analyse: Analyse
  markiert: string | null
  onAuswahl: (id: string) => void
}

export function Liste({ plan, analyse, markiert, onAuswahl }: Props) {
  const [gremium, setGremium] = useState('')
  const [person, setPerson] = useState('')
  const [status, setStatus] = useState<StatusFilter>('alle')
  const [sortierung, setSortierung] = useState<{ spalte: Spalte; auf: boolean }>({ spalte: 'start', auf: true })

  const gremien = useMemo(() => new Map(plan.gremien.map((g) => [g.id, g])), [plan])
  const befunde = useMemo(() => {
    const m = new Map<string, { konflikte: string[]; warnungen: string[] }>()
    for (const [liste, art] of [
      [analyse.konflikte, 'konflikte'],
      [analyse.warnungen, 'warnungen'],
    ] as const) {
      for (const b of liste) {
        // Überlast betrifft den Tag, nicht einen einzelnen Eintrag: nicht in die Zeile schreiben
        if (b.typ === 'UEBERLAST_TAG') continue
        for (const id of b.eintragIds) {
          const x = m.get(id) ?? { konflikte: [], warnungen: [] }
          x[art].push(b.text)
          m.set(id, x)
        }
      }
    }
    return m
  }, [analyse])

  const zeilen = useMemo(() => {
    const gefiltert = plan.eintraege.filter((e) => {
      const b = befunde.get(e.id)
      if (gremium && e.gremiumId !== gremium) return false
      if (person && !e.beteiligte.includes(person)) return false
      if (status === 'offen' && e.erledigt) return false
      if (status === 'erledigt' && !e.erledigt) return false
      if (status === 'konflikt' && !b?.konflikte.length) return false
      if (status === 'warnung' && !b?.warnungen.length) return false
      return true
    })
    const wert = (id: string, s: Spalte): string | number => {
      const e = plan.eintraege.find((x) => x.id === id)!
      if (s === 'puffer') return analyse.fenster.get(id)?.puffer ?? Number.POSITIVE_INFINITY
      if (s === 'gremium') return e.gremiumId
      if (s === 'id') return e.id
      return e.start
    }
    return gefiltert.sort((a, b) => {
      const x = wert(a.id, sortierung.spalte)
      const y = wert(b.id, sortierung.spalte)
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
      return (sortierung.auf ? c : -c) || a.start.localeCompare(b.start)
    })
  }, [plan, analyse, befunde, gremium, person, status, sortierung])

  function kopf(spalte: Spalte, text: string) {
    const aktiv = sortierung.spalte === spalte
    return (
      <th aria-sort={aktiv ? (sortierung.auf ? 'ascending' : 'descending') : 'none'}>
        <button type="button" className="sortieren" onClick={() => setSortierung({ spalte, auf: aktiv ? !sortierung.auf : true })}>
          {text} {aktiv ? (sortierung.auf ? '▲' : '▼') : ''}
        </button>
      </th>
    )
  }

  return (
    <section className="liste" aria-label="Liste">
      <div className="werkzeuge">
        <label>
          Gremium{' '}
          <select value={gremium} onChange={(e) => setGremium(e.target.value)}>
            <option value="">alle</option>
            {plan.gremien.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Person{' '}
          <select value={person} onChange={(e) => setPerson(e.target.value)}>
            <option value="">alle</option>
            {plan.personen.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.rolle})
              </option>
            ))}
          </select>
        </label>
        <label>
          Status{' '}
          <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
            <option value="alle">alle</option>
            <option value="offen">offen</option>
            <option value="erledigt">erledigt</option>
            <option value="konflikt">mit Konflikt</option>
            <option value="warnung">mit Warnung</option>
          </select>
        </label>
        <span className="tipp">{zeilen.length} von {plan.eintraege.length} Einträgen</span>
      </div>
      <div className="tabelle-scroll">
        <table>
          <thead>
            <tr>
              {kopf('start', 'Datum')}
              {kopf('id', 'ID')}
              <th>Titel</th>
              {kopf('gremium', 'Gremium')}
              <th>Beteiligte</th>
              <th>Fenster</th>
              {kopf('puffer', 'Puffer')}
              <th>Hinweise</th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map((e) => {
              const f = analyse.fenster.get(e.id)
              const b = befunde.get(e.id)
              const g = gremien.get(e.gremiumId)
              return (
                <tr
                  key={e.id}
                  className={`${markiert === e.id ? 'markiert' : ''} ${e.erledigt ? 'erledigt' : ''}`}
                  onClick={() => onAuswahl(e.id)}
                >
                  <td>
                    {formatiereDatum(e.start)}
                    {e.ende ? `–${formatiereDatum(e.ende)}` : ''}
                    {e.uhrzeit ? ` ${e.uhrzeit}` : ''}
                  </td>
                  <td>
                    <button type="button" className="link" onClick={() => onAuswahl(e.id)}>
                      {e.id}
                    </button>
                  </td>
                  <td className="titel">
                    {e.art === 'sitzung' ? '◆ ' : ''}
                    {e.titel}
                    {f?.fest ? <span className="kennung">fest</span> : null}
                  </td>
                  <td>
                    <span className="farbpunkt" style={{ background: g?.farbe }} aria-hidden="true" />
                    {g?.name ?? e.gremiumId}
                  </td>
                  <td>{e.beteiligte.join(', ') || '–'}</td>
                  <td>
                    {f?.fest
                      ? '–'
                      : `${f?.fruehest ? formatiereDatum(f.fruehest) : 'offen'} – ${f?.spaetest ? formatiereDatum(f.spaetest) : 'offen'}`}
                  </td>
                  <td className={f?.puffer != null && f.puffer < plan.einstellungen.mindestPufferArbeitstage && !f.fest ? 'knapp' : ''}>
                    {f?.fest || f?.puffer == null ? '–' : `${f.puffer} AT`}
                  </td>
                  <td className="hinweise">
                    {b?.konflikte.map((t) => (
                      <div key={t} className="konflikt">
                        {t}
                      </div>
                    ))}
                    {b?.warnungen.map((t) => (
                      <div key={t} className="warnung">
                        {t}
                      </div>
                    ))}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
