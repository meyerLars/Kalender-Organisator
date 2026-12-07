# Entscheidungen

Getroffene Annahmen mit Begründung. Wer davon abweicht, ändert den Eintrag hier (Datum + Grund), statt still anders umzusetzen.

| Nr. | Entscheidung | Warum | Status |
|---|---|---|---|
| E1 | Statische Web-App: Vite + React + TypeScript, kein Backend in v1 | GitHub Pages hostet nur statische Seiten; reicht für Demo und Einzelnutzung | gesetzt (07.12.2026) |
| E2 | Hosting über GitHub Pages, Deployment über GitHub Actions | Wunsch: öffentlich zeigbar, automatisch aktualisiert | gesetzt |
| E3 | Echte Daten nur in `data/private/` (gitignored), nie im Build; Demo-Daten anonymisiert und um 18 Wochen verschoben | Pages-Seiten sind öffentlich, auch aus privaten Repos (private Pages nur mit GitHub Enterprise Cloud) | gesetzt |
| E4 | Planung auf Tagesebene; Abstände in Arbeits- oder Kalendertagen; Uhrzeit nur Anzeige | Alle vorhandenen Daten sind tagesgenau; Minutenplanung vervielfacht die Komplexität | Phase 2 offen |
| E5 | Verschieben nach „minimaler Änderung“: nur Einträge, die eine Regel verletzen, bewegen sich; feste Einträge nie; immer Vorschau + Undo | Sonst würfelt jede kleine Änderung den ganzen Plan neu durch, und Sitzungen mit anderen Menschen lassen sich nicht per Klick verschieben | gesetzt |
| E6 | Dokumentenlenkung = Status, Version, Historie, Ablage-Link je Unterlage; keine Dateiablage | Echte Dateiablage mit Versionierung kann SharePoint schon; hier geht es um den Weg der Unterlage durch die Gremien | offen (Frage 5) |
| E7 | Domänenbegriffe im Code deutsch ohne Umlaute (`gremium`, `eintrag`, `abhaengigkeit`), Technik englisch, Oberfläche deutsch | Gleiche Wörter in Fachgespräch, Daten und Code | gesetzt |
| E8 | Feiertage NRW berechnet, abschaltbar | AR-Fristen sind echte Fristen; ein Vorschlag auf einem Feiertag wäre falsch | gesetzt |
| E9 | Slot-Einträge (Freigabe in GF-Sitzung/GF-Umlauf) gelten als fest, solange keine Slot-Serie gepflegt ist. „Gepflegt“ = optionales Feld `gepflegt: true` an der Slot-Serie (fehlt = nicht gepflegt) | Bekannte GF-Termine sind nur aus drei Daten abgeleitet | offen (Frage 3); Feld `gepflegt` ergänzt (07.12.2026) |
| E10 | Abhängigkeiten in den Daten sind aus der Reihenfolge abgeleitet (`quelle: "vermutet"`), Versand ≥ 14 Kalendertage vor Sitzung | Die Quelle hatte nur Daten, keine Regeln | offen (Fragen 1, 2) |
| E11 | Engine ist reines TypeScript ohne React, DOM oder `Date.now()`; `heute` ist Parameter | Testbar, später auch auf einem Server nutzbar | gesetzt |
| E12 | Kein Router mit echten Pfaden, Tabs über State oder Hash | GitHub Pages liefert für unbekannte Pfade 404 | gesetzt |
| E13 | Repo ist öffentlich seit M0; Deployment auf GitHub Pages bei jedem Push auf `main` (zusätzlich manuell startbar) | Ursprünglich privat bis M4 geplant; geändert am 07.12.2026, damit Actions und Pages schon während der Entwicklung laufen. Historie vorher auf verbotene Begriffe geprüft (0 Treffer) | geändert (07.12.2026) |
| E14 | Versionierte Dateien enthalten nur Demo-Begriffe; echte Kürzel stehen in `data/private/`; ein pre-commit-Hook prüft das | Beim Veröffentlichen wird die gesamte Git-Historie öffentlich | gesetzt (07.12.2026) |
| E15 | Node 26 (LTS, `.nvmrc`) lokal und in CI; TypeScript bleibt auf 6.0 | Vite 8, Vitest 5 und ESLint 10 brauchen Node ≥ 22.12; typescript-eslint unterstützt TypeScript 7 noch nicht | gesetzt (07.12.2026) |
| E16 | Hooks prüfen zusätzlich Commit-Messages (`commit-msg`) und blockieren gestagte Pfade unter `data/private/` (auch bei `git add -f`) | Commit-Messages werden mit dem Repo öffentlich; `.gitignore` schützt nicht vor `git add -f` | gesetzt (07.12.2026) |
| E17 | „Frühest“ wird aus dem **aktuellen** Datum der direkten Vorgänger berechnet, „spätest“ aus dem spätesten Start der Nachfolger (4.3) | 4.3 lässt offen, ob frühest vom aktuellen oder frühesten Datum der Vorgänger rechnet; die Kaskade (4.5) braucht das aktuelle, damit ein Nachfolger erkennt, dass er nachziehen muss | Annahme (07.12.2026) |
| E18 | Erledigte Einträge gelten wie feste: Fenster = eigenes Datum, keine Puffer-, Slot- oder Überlast-Warnung für Tage vor `heute` | Was erledigt ist, ist passiert und bewegt sich nicht mehr | Annahme (07.12.2026) |
| E19 | Verletzte Abhängigkeit vor einem festen Eintrag = `FIX_VERLETZT`, vor einem beweglichen = `ABHAENGIGKEIT`. Negativer Puffer ist kein eigener Konflikt, weil er immer mit einer verletzten Abhängigkeit einhergeht; `PUFFER_KNAPP` nur für bewegliche Einträge | Feste Einträge haben immer Puffer 0; ohne Ausnahme stünde an jeder Sitzung eine Warnung | Annahme (07.12.2026) |
| E20 | Feiertage aller 16 Bundesländer, nur landesweit geltende (keine Gemeinde-Feiertage wie Fronleichnam in Teilen Sachsens) | `einstellungen.bundesland` ist frei wählbar; Standard bleibt NW | gesetzt (07.12.2026) |
