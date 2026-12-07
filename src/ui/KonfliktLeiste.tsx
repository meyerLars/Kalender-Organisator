import type { Analyse, Befund } from '../engine/konflikte.ts'

const TYP_TEXT: Record<Befund['typ'], string> = {
  ABHAENGIGKEIT: 'Abhängigkeit',
  FIX_VERLETZT: 'Fester Termin',
  ABWESENHEIT: 'Abwesenheit',
  KEIN_ARBEITSTAG: 'Kein Arbeitstag',
  UEBERLAST_TAG: 'Voller Tag',
  UEBERLAST_PERSON: 'Person ausgelastet',
  SLOT: 'Slot',
  PUFFER_KNAPP: 'Puffer knapp',
}

interface Props {
  analyse: Analyse
  onAuswahl: (id: string) => void
}

export function KonfliktLeiste({ analyse, onAuswahl }: Props) {
  const eintrag = (b: Befund, i: number) => (
    <li key={`${b.typ}-${i}`}>
      <button
        type="button"
        className={`befund ${b.stufe} ${b.ampel ?? ''}`}
        onClick={() => b.eintragIds[0] && onAuswahl(b.eintragIds[b.eintragIds.length - 1]!)}
      >
        <span className="typ">{TYP_TEXT[b.typ]}</span>
        {b.text}
      </button>
    </li>
  )
  const kritisch = analyse.warnungen.filter((w) => w.typ === 'UEBERLAST_TAG' || w.typ === 'UEBERLAST_PERSON')
  const weitere = analyse.warnungen.filter((w) => !kritisch.includes(w))
  return (
    <aside className="konfliktleiste" aria-label="Konflikte und kritische Tage">
      <h2>
        Konflikte <span className={`zahl ${analyse.konflikte.length ? 'rot' : 'gruen'}`}>{analyse.konflikte.length}</span>
      </h2>
      {analyse.konflikte.length === 0 ? <p className="leer">Keine Konflikte.</p> : <ul>{analyse.konflikte.map(eintrag)}</ul>}
      <h2>
        Kritische Tage <span className="zahl gelb">{kritisch.length}</span>
      </h2>
      {kritisch.length === 0 ? <p className="leer">Keine überlasteten Tage.</p> : <ul>{kritisch.map(eintrag)}</ul>}
      <details open={weitere.length <= 5}>
        <summary>
          <h2>
            Weitere Warnungen <span className="zahl gelb">{weitere.length}</span>
          </h2>
        </summary>
        {weitere.length === 0 ? <p className="leer">Keine.</p> : <ul>{weitere.map(eintrag)}</ul>}
      </details>
    </aside>
  )
}
