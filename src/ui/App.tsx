import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import demoJson from '../../data/demo/demo-zyklus.json'
import { entferneEintrag } from '../engine/bearbeiten.ts'
import { formatiereDatum } from '../engine/datum.ts'
import { analysiere } from '../engine/konflikte.ts'
import { pruefePlan } from '../engine/schema.ts'
import type { IsoDatum, Plan } from '../engine/typen.ts'
import { verschiebe } from '../engine/verschieben.ts'
import { planAbHeute } from '../engine/zeitversatz.ts'
import { browserSpeicher, exportiereJson, importiereJson } from '../speicher/speicher.ts'
import { BearbeitenDialog, type DialogModus, type Speichern } from './dialoge/BearbeitenDialog.tsx'
import { Vorschau, type VorschauDaten } from './dialoge/Vorschau.tsx'
import { KonfliktLeiste } from './KonfliktLeiste.tsx'
import { Kalender } from './kalender/Kalender.tsx'
import { Liste } from './liste/Liste.tsx'
import { demoVersatz, SZENARIEN, szenarioMoeglich, szenarioStart, type Szenario } from './szenarien.ts'
import { starteVerlauf, verlaufReducer } from './verlauf.ts'
import { Zeitstrahl } from './zeitstrahl/Zeitstrahl.tsx'

/** Stichtag, zu dem die Original-Demo passt (Abnahmekriterien). Die Oberfläche verschiebt die Demo auf heute. */
const DEMO_STICHTAG = '2027-02-01'

/** Heutiges Datum in lokaler Zeit. Nur in der Oberfläche; die Engine bekommt „heute“ als Parameter. */
function echtesHeute(): IsoDatum {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function originalDemo(): Plan {
  const r = pruefePlan(structuredClone(demoJson))
  if (!r.ok) throw new Error(`Demo-Daten ungültig:\n${r.fehler.join('\n')}`)
  return r.plan
}

/** Demo so verschoben, dass der Zyklus ab heute läuft (ganze Wochen, Feiertage umgangen). */
function demoPlan(heute: IsoDatum): Plan {
  return planAbHeute(originalDemo(), DEMO_STICHTAG, heute).plan
}

const speicher = browserSpeicher(window.localStorage)
const START_HEUTE = echtesHeute()
const gespeichert = speicher.laden()
// Eine unveränderte Original-Demo aus einer früheren Version wird durch die Demo ab heute ersetzt.
const startPlan =
  gespeichert && JSON.stringify(gespeichert.plan) !== JSON.stringify(originalDemo()) ? gespeichert.plan : demoPlan(START_HEUTE)

// Ansicht über den Hash, weil GitHub Pages keine echten Pfade kennt (E12)
type Ansicht = 'zeitstrahl' | 'kalender' | 'liste'
function ansichtAusHash(): Ansicht {
  const h = window.location.hash.slice(1)
  return h === 'liste' || h === 'kalender' ? h : 'zeitstrahl'
}
function abonniereHash(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

interface Meldung {
  art: 'info' | 'fehler'
  text: string
  details?: string[]
}

export function App() {
  const [verlauf, dispatch] = useReducer(verlaufReducer, startPlan, starteVerlauf)
  // Stichtag ist immer das echte Heute; in der Kopfzeile für Vorführungen änderbar
  const [heute, setHeute] = useState<IsoDatum>(START_HEUTE)
  const ansicht = useSyncExternalStore(abonniereHash, ansichtAusHash)
  const [markiert, setMarkiert] = useState<string | null>(null)
  const [dialog, setDialog] = useState<DialogModus | null>(null)
  const [vorschau, setVorschau] = useState<VorschauDaten | null>(null)
  const [meldung, setMeldung] = useState<Meldung | null>(null)
  const dateiRef = useRef<HTMLInputElement>(null)
  const plan = verlauf.plan

  useEffect(() => speicher.speichern({ plan, heute }), [plan, heute])
  const analyse = useMemo(() => analysiere(plan, heute), [plan, heute])

  const uebernehmen = useCallback((neu: Plan, beschreibung: string) => {
    dispatch({ typ: 'setzen', plan: neu, beschreibung })
    setMeldung({ art: 'info', text: `${beschreibung}. Rückgängig mit dem Pfeil oben oder Strg/⌘+Z.` })
  }, [])

  const zeigeVorschau = useCallback(
    (basis: Plan, id: string, neuerStart: IsoDatum, titel: string) => {
      try {
        setVorschau({ titel, eintragId: id, basis, ergebnis: verschiebe(basis, id, neuerStart, heute), vorher: analysiere(basis, heute).konflikte })
      } catch (e) {
        setMeldung({ art: 'fehler', text: (e as Error).message })
      }
    },
    [heute],
  )

  // Tastatur: Undo/Redo
  useEffect(() => {
    function taste(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return
      if (dialog || vorschau || (e.target as HTMLElement).closest('input, textarea, select')) return
      e.preventDefault()
      dispatch({ typ: e.shiftKey ? 'wiederholen' : 'rueckgaengig' })
    }
    window.addEventListener('keydown', taste)
    return () => window.removeEventListener('keydown', taste)
  }, [dialog, vorschau])

  function auswahl(id: string) {
    setMarkiert(id)
    setDialog({ art: 'bearbeiten', id })
  }

  function szenario(s: Szenario) {
    setMeldung(null)
    if (s.art === 'verschieben') {
      setMarkiert(s.id)
      zeigeVorschau(plan, s.id, szenarioStart(plan, s), `Szenario ${s.key}: ${s.titel}`)
    } else {
      setDialog({
        art: 'neu',
        vorlage: { eintrag: { ...s.eintrag, start: heute }, vorgaenger: s.vorgaenger, nachfolger: s.nachfolger, vorschlagen: true },
      })
    }
  }

  function gespeichertImDialog(s: Speichern) {
    setDialog(null)
    if (s.art === 'direkt') uebernehmen(s.plan, s.beschreibung)
    else zeigeVorschau(s.basis, s.id, s.neuerStart, s.beschreibung)
  }

  async function importieren(datei: File) {
    const r = importiereJson(await datei.text())
    if (!r.ok) {
      setMeldung({ art: 'fehler', text: `Import von „${datei.name}“ abgelehnt:`, details: r.fehler.slice(0, 20) })
      return
    }
    uebernehmen(r.plan, `„${datei.name}“ importiert`)
  }

  function exportieren() {
    const url = URL.createObjectURL(new Blob([exportiereJson(plan)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `kalender-plan-${heute}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const demoSzenarien = SZENARIEN.filter((s) => szenarioMoeglich(plan, s))

  return (
    <div className="app">
      <header className="kopf">
        <div className="marke">
          <span className="untertitel">Kalender-Organisator</span>
          <h1>{plan.meta.titel}</h1>
        </div>
        <div className="kopf-aktionen">
          <label className="stichtag" title="„Heute“ für Fenster, Vorschläge und Warnungen. Startet immer mit dem echten Datum.">
            Stichtag <input type="date" value={heute} onChange={(e) => e.target.value && setHeute(e.target.value)} />
          </label>
          <button type="button" onClick={() => dispatch({ typ: 'rueckgaengig' })} disabled={!verlauf.zurueck.length} title="Rückgängig (Strg/⌘+Z)" aria-label="Rückgängig">
            ↶
          </button>
          <button type="button" onClick={() => dispatch({ typ: 'wiederholen' })} disabled={!verlauf.vor.length} title="Wiederholen (Strg/⌘+Umschalt+Z)" aria-label="Wiederholen">
            ↷
          </button>
          <button type="button" className="primaer" onClick={() => setDialog({ art: 'neu' })}>
            + Neuer Eintrag
          </button>
          <button type="button" onClick={() => dateiRef.current?.click()}>
            Importieren
          </button>
          <input
            ref={dateiRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void importieren(f)
              e.target.value = ''
            }}
          />
          <button type="button" onClick={exportieren}>
            Exportieren
          </button>
          <button
            type="button"
            onClick={() => {
              const h = echtesHeute()
              uebernehmen(demoPlan(h), 'Demo zurückgesetzt (ab heute)')
              setHeute(h)
            }}
          >
            Demo zurücksetzen
          </button>
        </div>
      </header>

      {demoSzenarien.length > 0 && (
        <nav className="szenarien" aria-label="Demo-Szenarien">
          <span className="tipp">Szenarien:</span>
          {demoSzenarien.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => szenario(s)}
              title={s.art === 'verschieben' ? `${s.beschreibung}: ${s.id} auf ${formatiereDatum(szenarioStart(plan, s))}` : s.beschreibung}
            >
              <strong>{s.key}</strong> {s.titel}
            </button>
          ))}
        </nav>
      )}

      {meldung && (
        <div className={`meldung ${meldung.art}`} role={meldung.art === 'fehler' ? 'alert' : 'status'}>
          <span>{meldung.text}</span>
          {meldung.details && (
            <ul>
              {meldung.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
          <button type="button" className="schliessen" aria-label="Meldung schließen" onClick={() => setMeldung(null)}>
            ✕
          </button>
        </div>
      )}

      <nav className="tabs" aria-label="Ansicht">
        <a href="#zeitstrahl" aria-current={ansicht === 'zeitstrahl' ? 'page' : undefined}>
          Zeitstrahl
        </a>
        <a href="#kalender" aria-current={ansicht === 'kalender' ? 'page' : undefined}>
          Kalender
        </a>
        <a href="#liste" aria-current={ansicht === 'liste' ? 'page' : undefined}>
          Liste
        </a>
        <span className="zusammenfassung">
          {plan.eintraege.length} Einträge · {plan.gremien.length} Gremien · {plan.unterlagen.length} Unterlagen
        </span>
      </nav>

      <main className="inhalt">
        <div className="ansicht">
          {ansicht === 'zeitstrahl' ? (
            <Zeitstrahl
              plan={plan}
              analyse={analyse}
              heute={heute}
              markiert={markiert}
              onAuswahl={auswahl}
              onVerschieben={(id, start) => {
                setMarkiert(id)
                zeigeVorschau(plan, id, start, `${id} verschieben`)
              }}
            />
          ) : ansicht === 'kalender' ? (
            <Kalender
              plan={plan}
              analyse={analyse}
              heute={heute}
              markiert={markiert}
              onAuswahl={auswahl}
              onVerschieben={(id, start) => {
                setMarkiert(id)
                zeigeVorschau(plan, id, start, `${id} verschieben`)
              }}
              onNeu={(datum) => setDialog({ art: 'neu', vorlage: { eintrag: { start: datum }, vorgaenger: [], nachfolger: [] } })}
            />
          ) : (
            <Liste plan={plan} analyse={analyse} markiert={markiert} onAuswahl={auswahl} />
          )}
        </div>
        <KonfliktLeiste analyse={analyse} onAuswahl={auswahl} />
      </main>

      <footer className="fuss">
        Daten bleiben in diesem Browser (localStorage) und werden nirgends hochgeladen. Demo mit fiktiven Daten
        {demoVersatz(plan) !== 0 && szenarioMoeglich(plan, SZENARIEN[0]!)
          ? `, um ${Math.abs(demoVersatz(plan) / 7)} Wochen verschoben, damit der Zyklus ab heute läuft`
          : ''}
        .
      </footer>

      {dialog && (
        <BearbeitenDialog
          key={dialog.art === 'bearbeiten' ? dialog.id : 'neu'}
          plan={plan}
          heute={heute}
          modus={dialog}
          onSpeichern={gespeichertImDialog}
          onLoeschen={(id) => {
            setDialog(null)
            uebernehmen(entferneEintrag(plan, id), `${id} gelöscht`)
          }}
          onAbbrechen={() => setDialog(null)}
        />
      )}

      {vorschau && (
        <Vorschau
          key={`${vorschau.eintragId}-${vorschau.ergebnis.aenderungen.map((a) => a.neu).join()}`}
          daten={vorschau}
          heute={heute}
          onAbbrechen={() => setVorschau(null)}
          onUebernehmen={() => {
            const beschreibung =
              vorschau.ergebnis.aenderungen.length > 1
                ? `${vorschau.titel} (${vorschau.ergebnis.aenderungen.length} Einträge verschoben)`
                : vorschau.titel
            uebernehmen(vorschau.ergebnis.plan, beschreibung)
            setVorschau(null)
          }}
          onAndererTag={(start) => zeigeVorschau(vorschau.basis, vorschau.eintragId, start, `${vorschau.eintragId} auf vorgeschlagenen Tag`)}
        />
      )}
    </div>
  )
}
