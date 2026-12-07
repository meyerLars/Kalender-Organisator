# Kalender-Organisator

Web-App für Gremienplanung bis zu einer Zielsitzung (z. B. Aufsichtsratssitzung): Termine mit Abhängigkeiten, automatisches Nachziehen beim Verschieben, Vorschlag des besten Tages, Dokumentenlenkung für Unterlagen. Ersetzt bisherige Excel-Planer. Wird als öffentliche Demo auf GitHub Pages gezeigt.

Nutzer: Lars. Antworte auf Deutsch, knapp und direkt.

## Wichtige Dateien

- `docs/ANFORDERUNGEN.md` ist die Quelle der Wahrheit: Regeln, Algorithmen, Meilensteine, Abnahmekriterien.
- `docs/ENTSCHEIDUNGEN.md`: getroffene Annahmen. Weichst du ab, trag es dort ein.
- `data/demo/demo-zyklus.json`: anonymisierte Demo-Daten (öffentlich, Grundlage für Tests).
- `data/private/`: echte Daten. **Nie committen, nie aus `src/` importieren, nie in den Build.** Nur lokal per Import in der Oberfläche oder in übersprungbaren Tests lesen.
- `data/private/KONTEXT.md` (falls vorhanden): echte Kürzel, Zuordnung zu den Demo-Begriffen, erwartete Werte für Tests mit echten Daten. Lesen ja, Inhalte **nie** in versionierte Dateien übernehmen.
- `data/private/verbotene-begriffe.txt`: Begriffe, die in keinem Commit vorkommen dürfen (geprüft durch den pre-commit-Hook aus M0).

**Das Repo wird öffentlich.** Alles, was je committet wird, steht später in der öffentlichen Git-Historie. In Code, Doku, Tests und Commit-Messages nur Demo-Begriffe verwenden.

## Stack und Befehle

Vite + React + TypeScript (strict) · Vitest · ESLint · zod für Import-Validierung · keine UI-Bibliothek nötig, Zeitstrahl als eigenes SVG.

```bash
npm run dev        # lokal starten
npm test           # Vitest
npm run typecheck  # tsc --noEmit
npm run lint
npm run build      # Ausgabe in dist/, base = /Kalender-Organisator/
```

(Die Befehle entstehen in Meilenstein M0.)

## Ordnerstruktur

```
src/
  engine/          reine Logik, kein React/DOM/Date.now()
    typen.ts schema.ts datum.ts feiertage.ts kalender.ts graph.ts fenster.ts
    auslastung.ts konflikte.ts besterTag.ts verschieben.ts unterlagen.ts
    *.test.ts
  speicher/        localStorage, Import/Export hinter einer Schnittstelle
  ui/              React-Komponenten (zeitstrahl/, liste/, unterlagen/, einstellungen/)
data/demo/  data/private/  docs/  .github/workflows/
```

## Regeln für den Code

- **Engine pur:** Funktionen bekommen Plan und `heute` als Parameter und geben neue Objekte zurück. Eingaben nie verändern.
- **Datum:** nur ISO-Strings `YYYY-MM-DD`, Rechnung in UTC über eigene Helfer in `engine/datum.ts`. Nie `new Date("YYYY-MM-DD")` mit lokaler Zeitzone vergleichen.
- **Tests zuerst für die Engine:** Jede Regel aus Abschnitt 4 und jedes Abnahmekriterium aus Abschnitt 9 der Anforderungen ist ein Test. Tests für echte Daten mit `describe.skipIf(!existsSync(...))`.
- **Konflikte und Vorschläge immer mit deutschem Klartext** (Begründung), weil die Oberfläche sie direkt zeigt.
- Domänenbegriffe deutsch ohne Umlaute (`gremium`, `eintrag`, `abhaengigkeit`, `unterlage`), technische Begriffe englisch.
- Keine neuen Abhängigkeiten ohne Grund; bei größeren Paketen kurz begründen.

## Arbeitsweise

1. Arbeite Meilenstein für Meilenstein (M0 → M6). Vor dem Start eines Meilensteins: kurzer Plan (Dateien, Tests, offene Punkte) und auf OK warten.
2. Fachliche Unklarheiten (siehe „Offene Fragen“ in den Anforderungen) nicht erfinden: nachfragen oder als Annahme in `ENTSCHEIDUNGEN.md` markieren.
3. Fertig heißt: `npm run typecheck && npm run lint && npm test && npm run build` grün.
4. Kleine Commits, Commit-Messages auf Deutsch. Vor jedem Commit prüfen, dass nichts aus `data/private/` gestaged ist. Pushen nur nach OK von Lars.

## Deployment

- GitHub Pages über `.github/workflows/deploy.yml` (Push auf `main`), Prüfungen über `ci.yml`.
- Vite `base` = `/Kalender-Organisator/`. Kein Router mit echten Pfaden (Pages kennt keine SPA-Fallbacks).
- Die Seite ist öffentlich. Darauf dürfen nur Demo-Daten landen.

## Fachbegriffe

| Kürzel | Bedeutung |
|---|---|
| AR | Aufsichtsrat; die AR-Sitzung ist das Ziel des Zyklus |
| Ausschüsse | Personalausschuss, Prüfungsausschuss; tagen vor dem AR |
| Jour fixe | Gremium mit eigener Sitzung |
| GF-Sitzung / GF-Umlauf | Freigabe durch die Geschäftsführung; Slot-Termine |
| Final-Check | Inhaltliche Endprüfung einer Unterlage (Demo: Person RF) |
| Sprechtext | Redetext für die Sitzung, eigene Unterlage mit eigenen Stationen |
| Fenster / Puffer | frühester–spätester Starttag / Arbeitstage bis zum spätesten Start |
