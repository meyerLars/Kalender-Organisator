# Anforderungen: Kalender-Organisator

Stand: 07.12.2026 · Quelle der Wahrheit für die Umsetzung. Änderungen hier eintragen, Entscheidungen in `ENTSCHEIDUNGEN.md`.

## 1. Ziel

Eine Web-App ersetzt die bisherigen Excel-Planer (Auftragsplaner, AR-Terminübersicht). Sie soll:

1. **Termine mit Abhängigkeiten** klar darstellen: Was muss vor wem passieren, mit welchem Mindestabstand?
2. **Verschiebungen weiterreichen**: Rutscht ein Termin, werden die abhängigen Termine auf den bestmöglichen Tag nachgezogen. Feste Termine (Sitzungen) bewegen sich nie; dann gibt es einen Konflikt.
3. **Den besten Tag vorschlagen**: Für einen neuen oder verschobenen Termin rechnet die App aus, wie voll die Tage sind, wer abwesend ist und welche Abstände nötig sind, und schlägt die drei besten Tage mit Begründung vor.
4. **Dokumentenlenkung light**: Jede Unterlage (z. B. „Unterlage Personalausschuss“, „Sprechtext Prüfungsausschuss“) durchläuft Stationen (Erstellung → Final-Check → Freigabe → Versand). Status, Version und Historie sind sichtbar.
5. **Öffentlich zeigbar** sein: Demo-Seite auf GitHub Pages, automatisch gebaut über GitHub Actions, mit anonymisierten Demo-Daten.

Geplant wird **rückwärts vom Ziel** (z. B. AR-Sitzung): Feste Sitzungen sind Anker, alles davor hat ein Zeitfenster.

## 2. Begriffe

| Begriff | Bedeutung |
|---|---|
| Gremium | Gruppe von Einträgen mit eigener Farbe, meist mit einer Sitzung am Ende (z. B. Jour fixe, Personalausschuss, Prüfungsausschuss, Aufsichtsrat). |
| Eintrag | Ein Termin oder eine Aufgabe mit Datum (eintägig oder Zeitraum). Arten: `sitzung`, `aufgabe`, `freigabe`, `frist`. |
| Fest (`fix`) | Wird nie automatisch verschoben. Sitzungen sind fest. |
| Slot | Eintrag, der nur an Terminen einer Sitzungsserie stattfinden kann (z. B. Freigabe in der GF-Sitzung). |
| Abhängigkeit | `von` → `nach` mit Mindestabstand in Arbeits- oder Kalendertagen. |
| Fenster | Frühester und spätester zulässiger Starttag eines Eintrags. |
| Puffer | Arbeitstage zwischen aktuellem Start und spätestem Start. Negativ = Konflikt. |
| Unterlage | Dokument, das über Stationen gelenkt wird. Einträge verweisen per `unterlageId` + `station` darauf. |
| Abwesenheit | Zeitraum, in dem eine Person keine Einträge übernehmen kann (z. B. Urlaub). |

## 3. Datenmodell

Referenz: `data/demo/demo-zyklus.json` (öffentlich) und `data/private/ar-zyklus-2026.json` (lokal, nie committen). Beide haben dasselbe Schema (`schemaVersion: 1`). Alle Daten sind ISO-Strings `YYYY-MM-DD`.

- `einstellungen`: Arbeitstage, Bundesland für Feiertage, Grenzwerte, Gewichte für den besten Tag.
- `personen`: `id` (Kürzel), `name`, `rolle`.
- `abwesenheiten`: `personId`, `von`, `bis` (inklusive), `grund`.
- `slotSerien`: `id`, `name`, `termineBekannt[]`.
- `gremien`: `id`, `name`, `farbe`, optional `istZiel`.
- `unterlagen`: `id`, `gremiumId`, `titel`, `version`, `status`, `ablageLink`, `historie[]`.
- `eintraege`: `id`, `gremiumId`, `titel`, `art`, `start`, `ende` (null = eintägig), `uhrzeit` (nur Anzeige), `fix`, `beteiligte[]`, `unterlageId`, `station`, `slot`, `erledigt`, `notiz`.
- `abhaengigkeiten`: `von`, `nach`, `mindestabstand {wert, einheit: "arbeitstage"|"kalendertage"}`, `quelle: "vermutet"|"bestaetigt"`, optional `hinweis`.

Import wird mit einem Schema (zod) geprüft. Unbekannte Felder bleiben erhalten (für spätere Versionen).

## 4. Regeln

### 4.1 Arbeitstage

- Arbeitstag = Wochentag aus `einstellungen.arbeitstage` (Mo–Fr) und kein Feiertag.
- Feiertage werden für `einstellungen.bundesland` berechnet (Osterformel), Standard NRW, abschaltbar.
- Mehrtägige Einträge belegen jeden Arbeitstag zwischen `start` und `ende`.

### 4.2 Abhängigkeiten

- Mindestabstand `n` Arbeitstage: `nach.start ≥ addArbeitstage(von.ende ?? von.start, n)`. `n = 0` heißt gleicher Tag erlaubt.
- Mindestabstand `n` Kalendertage: `nach.start ≥ (von.ende ?? von.start) + n Tage`, danach auf den nächsten Arbeitstag runden.
- Zyklen sind verboten. Das Anlegen einer Abhängigkeit, die einen Zyklus erzeugt, wird mit Meldung abgelehnt.
- Abhängigkeiten über Gremien hinweg sind erlaubt.

### 4.3 Fenster und Puffer

- **Frühest** (Vorwärtsrechnung): größter Wert aus allen Vorgängern laut 4.2. Ohne Vorgänger: keine Untergrenze.
- **Spätest** (Rückwärtsrechnung, vom Ziel aus): kleinster Wert aus allen Nachfolgern, gerechnet von deren **spätestem** Start, verankert an festen Einträgen (deren Datum gilt). Ohne Nachfolger: keine Obergrenze.
- Feste Einträge haben Fenster = eigenes Datum.
- Puffer = Arbeitstage von `start` bis `spätest`. Unter `mindestPufferArbeitstage` = Warnung, unter 0 = Konflikt.
- `heute` ist ein Parameter der Engine (nie `Date.now()` in der Engine). Vergangene und erledigte Einträge erzeugen keine Konflikte wegen `heute`.

### 4.4 Konflikte und Warnungen

| Typ | Stufe | Wann |
|---|---|---|
| `ABHAENGIGKEIT` | Konflikt | Mindestabstand verletzt |
| `FIX_VERLETZT` | Konflikt | Ein fester Eintrag müsste sich bewegen |
| `ABWESENHEIT` | Konflikt | Beteiligte Person ist an einem belegten Tag abwesend |
| `KEIN_ARBEITSTAG` | Konflikt | Start oder Ende auf Wochenende/Feiertag |
| `UEBERLAST_TAG` | Warnung | Einträge am Tag ≥ `warnSchwelleProTag` (gelb), ≥ `maxEintraegeProTag` (rot) |
| `UEBERLAST_PERSON` | Warnung | Einträge einer Person am Tag > `maxEintraegeProPersonUndTag` |
| `SLOT` | Warnung | Slot-Eintrag liegt nicht auf einem bekannten Serientermin |
| `PUFFER_KNAPP` | Warnung | Puffer unter Mindestpuffer |

Jeder Konflikt hat Typ, betroffene Einträge und einen deutschen Klartext.

### 4.5 Verschieben und Kaskade

Grundsatz: **minimale Änderung**. Es bewegt sich nur, was eine Regel verletzt. Wer alles neu optimieren will, nutzt bewusst „Abhängige neu optimieren“.

Ablauf `verschiebe(plan, eintragId, neuerStart, heute)`:

1. Eintrag X bekommt `neuerStart`, Dauer in Arbeitstagen bleibt. Manuelle Verschiebungen sind immer erlaubt, auch auf feste oder Slot-Einträge (mit Warnung). X bewegt sich in dieser Operation nicht noch einmal.
2. **Vorwärts** (X später): Nachfolger in topologischer Reihenfolge prüfen. Liegt einer jetzt vor seinem frühesten Start, wird er auf den besten Tag in seinem Fenster gesetzt (4.6, mit Gewicht `verschiebung` relativ zu seinem alten Datum). Nachfolger bewegen sich nur nach hinten.
3. **Rückwärts** (X früher): Vorgänger analog, nur nach vorne.
4. Feste und Slot-Einträge (ohne gepflegte Serie) bewegen sich nie. Stattdessen `FIX_VERLETZT`.
5. Ist das Fenster leer (frühest > spätest), wird der Eintrag auf frühest gesetzt (Abhängigkeit geht vor Auslastung) und ein Konflikt gemeldet.
6. Jeder Eintrag bewegt sich pro Operation höchstens einmal. Damit endet die Kaskade immer.
7. Ergebnis ist **neu** (Original bleibt unverändert): `aenderungen[] {id, alt, neu, grund}`, `konflikte[]`, `warnungen[]`. Die UI zeigt das als Vorschau mit „Übernehmen“ / „Abbrechen“. Übernommene Änderungen sind rückgängig zu machen (Undo/Redo).

### 4.6 Bester Tag

Eingabe: Eintrag (neu oder bestehend), sein Fenster, `heute`, Plan. Ausgabe: bis zu 3 Vorschläge, sortiert, mit Begründung.

**Kandidaten:** alle Tage im Fenster, mindestens `heute`. Ohne Obergrenze: bis frühest + `suchHorizontArbeitstage`.

**Harte Regeln** (Kandidat fällt raus, Grund wird gesammelt):
- kein Arbeitstag oder Feiertag (für jeden belegten Tag bei Zeiträumen)
- eine beteiligte Person ist abwesend
- Tageslast wäre > `maxEintraegeProTag`
- Last einer beteiligten Person wäre > `maxEintraegeProPersonUndTag`
- Slot-Eintrag und Tag ist kein Serientermin (nur wenn die Serie gepflegt ist)

**Bewertung** (kleiner ist besser; Gewichte aus `einstellungen.gewichte`; der Eintrag selbst zählt nicht mit):

| Komponente | Berechnung |
|---|---|
| `tageslast` | Gewicht × Anzahl Einträge am Tag |
| `personenlast` | Gewicht × Einträge der Beteiligten am Tag |
| `nachbartage` | Gewicht × Einträge am vorherigen und nächsten Arbeitstag |
| `sitzungstag` | Gewicht, wenn am Tag oder am Folgetag eine Sitzung liegt |
| `pufferFehlt` | Gewicht × max(0, `mindestPufferArbeitstage` − Arbeitstage bis spätest) |
| `verschiebung` | Gewicht × Arbeitstage Abstand zum bisherigen Datum (nur beim Verschieben) |

Bei Gleichstand gewinnt der frühere Tag. Die Begründung nennt die Komponenten in Klartext, z. B. „2 Einträge an dem Tag · RF frei · 4 Arbeitstage Puffer“.

**Keine Lösung:** Meldung mit den häufigsten Ausschlussgründen und Optionen: Limit um 1 erhöhen, Fenster verlassen (erzeugt Konflikt). Nie stillschweigend einen schlechten Tag setzen.

Uhrzeiten und Abstände in Minuten zwischen Terminen einer Person sind **Phase 2** (siehe 8).

### 4.7 Dokumentenlenkung

- Status einer Unterlage: `entwurf` → `final-check` → `freigabe-ausstehend` → `freigegeben` → `versendet`. Zusätzlich `zurueckgewiesen` (geht zurück zu `entwurf`, Version +0.1).
- Der Status ergibt sich aus der letzten erledigten Station der zugehörigen Einträge. Manuell überschreibbar.
- Reihenfolge wird geprüft: `versendet` vor `freigegeben` erzeugt eine Warnung.
- Version: `0.x` bis zur Freigabe, Freigabe setzt `1.0`, Änderungen danach `1.1` usw.
- Jede Statusänderung schreibt einen Historieneintrag `{zeitpunkt, von, nach, version, kommentar}`.
- Ablage: nur ein Link (`ablageLink`, z. B. SharePoint). Die App speichert keine Dateien.
- Ampel je Unterlage: grün = nächste Station hat Puffer ≥ Mindestpuffer, gelb = knapp, rot = Konflikt oder überfällig.

## 5. Ansichten

1. **Zeitstrahl** (Hauptansicht): X = Datum, Y = eine Spur je Gremium (umschaltbar auf eine Zeile je Eintrag). Gremienfarben, Sitzungen als Raute, Zeiträume als Balken, Wochenenden/Feiertage grau, Abwesenheiten schraffiert, kritische Tage gelb/rot hinterlegt, Heute-Linie, Abhängigkeitspfeile ein-/ausblendbar. Klick öffnet Details. Später Drag & Drop mit Vorschau.
2. **Kalender**: Monats-, Wochen- und Tagesansicht umschaltbar, Einträge in Gremienfarbe, Feiertage, Abwesenheiten und kritische Tage markiert, Verschieben per Drag & Drop mit Vorschau (ergänzt 07.12.2026, siehe E26).
2. **Liste**: sortier- und filterbar (Gremium, Person, Status), Spalten Datum, Fenster, Puffer, Konflikte.
3. **Unterlagen-Board**: Spalten = Status, Karten = Unterlagen in Gremienfarbe mit nächster Station, Datum und Ampel.
4. **Konflikte & kritische Tage**: Seitenleiste mit allen Konflikten und Warnungen, Klick springt zum Eintrag.
5. **Einstellungen**: Personen, Abwesenheiten, Gremien, Slot-Serien, Grenzwerte, Gewichte.
6. **Bearbeiten-Dialog**: alle Felder, Vorgänger/Nachfolger wählen, Button „Besten Tag vorschlagen“.

UI auf Deutsch, auch am Handy lesbar (Zeitstrahl horizontal scrollbar). Kein Router mit echten Pfaden (GitHub Pages kennt keine SPA-Fallbacks): Tabs über State oder Hash-Routing.

## 6. Daten und Speicherung

- Speicherung im Browser (`localStorage`, Schlüssel mit Schema-Version). Kein Server.
- Erster Start: Demo-Daten aus `data/demo/demo-zyklus.json`. Button „Demo zurücksetzen“.
- Import/Export JSON (vollständig, Schema-geprüft). Echte Daten lädt man per Import; sie bleiben im Browser und werden nirgends hochgeladen.
- Export CSV (für Excel) und ICS (für Outlook) in M6.

## 7. Öffentliche Demo und Deployment

- Hosting: GitHub Pages, URL `https://meyerlars.github.io/Kalender-Organisator/`. Vite `base` entsprechend setzen (konfigurierbar).
- Workflow `ci.yml`: bei Push und Pull Request `npm ci`, Typecheck, Lint, Tests, Build.
- Workflow `deploy.yml`: baut und veröffentlicht mit den offiziellen Pages-Actions (aktuelle Major-Versionen prüfen). Rechte `pages: write`, `id-token: write`, `concurrency` gesetzt. **Solange das Repo privat ist, nur manueller Start (`workflow_dispatch`)**, weil Pages im kostenlosen Konto nur für öffentliche Repos läuft. Nach der Veröffentlichung zusätzlich bei Push auf `main`.
- In den Repo-Einstellungen muss unter Pages die Quelle „GitHub Actions“ gewählt sein (macht Lars von Hand, nach der Veröffentlichung).
- Lokaler pre-commit-Hook (ohne zusätzliches Paket, z. B. `.githooks/` + `git config core.hooksPath` im npm-`prepare`-Skript): blockiert Commits, wenn gestagte Dateien Begriffe aus `data/private/verbotene-begriffe.txt` enthalten (ganze Wörter, Groß-/Kleinschreibung beachten). Fehlt die Datei, nur Warnung.
- `data/private/` ist in `.gitignore` und darf aus `src/` nicht importiert werden (ESLint-Regel `no-restricted-imports`).
- **Demo-Szenarien** für die Präsentation, als Leiste mit je einem Klick (zeigt die Vorschau, übernimmt nichts ohne Bestätigung):
  - A „Freigabe rutscht eine Woche“ (Szenario A unten)
  - B „Freigabe rutscht zu weit: Sitzung in Gefahr“ (Szenario B)
  - C „Final-Check fällt in den Urlaub“ (Szenario C)
  - D „Neuen Termin einplanen“ (Szenario D)

## 8. Nicht in Version 1

Mehrbenutzer und Login, Backend, Outlook-Synchronisation, Dateiablage, Uhrzeit-Planung mit Minutenpuffern, Benachrichtigungen. Die Architektur soll diese Erweiterungen nicht verbauen (Engine ohne UI-Abhängigkeit, Speicherung hinter einer Schnittstelle).

## 9. Meilensteine und Abnahme

Jeder Meilenstein endet mit grünem `npm run typecheck && npm run lint && npm test && npm run build`. Abnahmekriterien der Engine werden als Vitest-Tests mit `data/demo/demo-zyklus.json` umgesetzt (`heute = 2027-02-01`, falls nicht anders angegeben).

### M0 Grundgerüst und Deployment
Vite + React + TypeScript (strict), ESLint, Vitest, Ordnerstruktur laut `CLAUDE.md`, beide Workflows, pre-commit-Hook. Startseite zeigt Titel und Anzahl Einträge, Gremien und Unterlagen der Demo-Daten.
**Abnahme:** CI ist grün; `npm run build && npm run preview` zeigt die Seite unter `/Kalender-Organisator/`; ein Test-Commit mit einem verbotenen Begriff wird blockiert. Die Pages-URL folgt bei der Veröffentlichung (siehe `START.md`).

### M1 Engine-Kern
Typen und zod-Schema, Datum/Arbeitstage/Feiertage, Abhängigkeitsgraph, Fenster und Puffer, Auslastung, Konflikte und Warnungen.
**Abnahme:**
- `addArbeitstage("2027-03-25", 1)` = `"2027-03-30"` (Karfreitag und Ostermontag NRW).
- Demo laden: 0 Konflikte.
- Warnungen `UEBERLAST_TAG` an 10.02., 17.02., 18.02., 23.02. und 01.03.2027; 01.03. rot (5 Einträge).
- Warnung `UEBERLAST_PERSON` für RF am 18.02.2027 (4 Einträge).
- Spätester Start von AR-7 = 11.03.2027 (14 Kalendertage vor AR-8).
- Abhängigkeit AR-8 → AR-1 anlegen wird als Zyklus abgelehnt.
- Echte Daten (`data/private/…`, nur lokal, Test wird übersprungen, wenn die Datei fehlt): 0 Konflikte; erwartete Warnungen stehen in `data/private/KONTEXT.md`.

### M2 Bester Tag und Kaskade (Engine)
**Abnahme:**
- **Szenario A:** AR-5 auf 08.03.2027 → AR-6 von 04.03. auf 09.03., AR-7 bleibt 10.03., AR-8 unverändert, 0 Konflikte, unter den Warnungen `SLOT` für AR-5. (Rechnung: 09.03. hat Bewertung 20, 10.03. hat 34.)
- **Szenario B:** AR-5 auf 11.03.2027 → AR-6 auf 12.03., AR-7 auf 15.03., mindestens ein Konflikt zwischen AR-7 und AR-8 (`FIX_VERLETZT`), AR-8 bleibt 25.03.
- **Szenario C:** AR-3 manuell auf 22.02.2027 → Konflikt `ABWESENHEIT` (RF). „Besten Tag vorschlagen“ für AR-3 liefert nur Tage ≤ 19.02., keinen davon am 18.02. (RF ausgelastet), jeden mit Begründung.
- **Szenario D:** neuer Eintrag „Abstimmung Vorstand“, beteiligt RF, nach AR-4 (1 Arbeitstag), vor AR-8 (5 Arbeitstage): alle Vorschläge zwischen 08.03. und 18.03.2027, keiner in RFs Abwesenheit, sortiert nach Bewertung.
- Kaskaden enden immer (Eigenschaftstest mit zufälligen azyklischen Graphen).
- Die Engine verändert ihre Eingaben nie.

### M3 Oberfläche Basis
Zeitstrahl (nur lesen), Liste, Bearbeiten-Dialog, Konfliktleiste, Speicherung, Import/Export JSON, Demo zurücksetzen.
**Abnahme:** Demo-Zeitstrahl zeigt alle 5 Gremien, die Abwesenheit und die kritischen Tage; Import der echten Datei funktioniert lokal.

### M4 Oberfläche Interaktion
Verschieben mit Vorschau (Dialog und Drag & Drop), Undo/Redo, neuer Eintrag mit Top-3-Vorschlägen, Demo-Szenarien-Leiste A–D.
**Abnahme:** Szenarien A–D sind in der Oberfläche mit je einem Klick vorführbar. Ab hier ist die Seite präsentierbar.

### M5 Dokumentenlenkung
Unterlagen-Board, Status, Version, Historie, Ampel, Station erledigt setzen.

### M6 Extras
Export CSV und ICS, Druckansicht, Einstellungen-UI für Gewichte, **Zyklus-Vorlage**: aus einem bestehenden Zyklus die Abstände zur Zielsitzung speichern und für ein neues Sitzungsdatum alle Einträge rückwärts neu erzeugen.

## 10. Offene Fragen (fachlich, nicht erfinden)

1. Gibt es eine feste Frist „Versand an AR/Ausschuss X Tage vor Sitzung“? Bisher angenommen: 14 Kalendertage.
2. Stimmen die vermuteten Abhängigkeiten (`quelle: "vermutet"`), besonders gremienübergreifend (Ausschüsse vor AR, Finanzteil vor Prüfungsausschuss)?
3. Haben GF-Sitzung und GF-Umlauf einen festen Rhythmus? Dann können Slot-Serien automatisch erzeugt werden.
4. Wie viele Einträge pro Tag schafft die Person mit den Final-Checks realistisch (bisher 2)?
5. Reicht „Status + Link“ als Dokumentenlenkung, oder braucht es Freigaben mit Rollen und echte Versionsablage?
6. Wer nutzt das Tool außer dir? Ab mehreren Nutzern braucht es ein Backend.
7. Darf die Demo öffentlich sein und mit wem ist das abgestimmt?
