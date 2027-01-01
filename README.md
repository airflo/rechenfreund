# Rechenfreund

Eine ruhige, stressfreie **Progressive Web App (PWA)** zum Mathe-Üben für Kinder in der Grundschule.

## Highlights
- **Kein Zeitdruck, keine Blockaden:** Niemals sichtbare Timer, Countdowns oder grell-rote Fehlermeldungen. Sanfte Ermutigung, kindgerechte Rechentipps und jederzeit die Möglichkeit, die Lösung anzuschauen.
- **Tier-Begleiter & Belohnungen:** 5 wählbare SVG-Tierfreunde (Fiete, Mila, Bruno, Lotta, Emil), sanfte Web-Audio-Klänge (jederzeit stummschaltbar) und Pastell-Feuerwerk (respektiert „Weniger Bewegung“).
- **Rechenarten & Einstellungen:**
  - **Plus & Minus:** Zahlenräume bis 10, 20, 100 und 1.000 (alle Zahlen und Ergebnisse bleiben im gewählten Zahlenraum); ab bis 20 mit Zehnerübergang (ohne / mit / gemischt).
  - **Mal & Geteilt:** Zahlenräume bis 100 (Kleines 1×1), 1.000 und 10.000; bei größeren Zahlenräumen wählbar, ob ein Faktor/Teiler bis 10 bleibt oder beide größer sind; Division wahlweise glatt oder mit Rest.
  - **Übungsablauf:** Kleine, druckfreie Runden (8 / 10 / 12 Aufgaben) oder freies Üben.
- **Zettelkasten (5 Fächer):** Sicher gelöste Aufgaben kommen seltener, knifflige oder länger überlegte Aufgaben kehren dosiert zurück.
- **Lernmodule mit Abhak-Tracking:** Kleines Einmaleins (1er–10er-Reihe mit Königsaufgaben & Zudecken-Modus) und Verliebte Zahlen (bis 10 mit Zehnerfeld & Zehner bis 100).
- **Lernblick & Muster-Erkennung:** Zeigt ohne Login oder Zugangssperre Stärken, Übungsempfehlungen mit 1-Klick-Start, Zettelkasten-Verteilung und Trainingsverlauf (einzeln oder komplett löschbar).
- **Offline-PWA & App-Updates:** Funktioniert komplett offline (inkl. lokal gebündelter Schriftart & IndexedDB) mit automatischer sowie manueller Update-Prüfung in den Einstellungen – ohne Datenverlust.

## Entwicklung & Erweiterbarkeit
```bash
npm install
npm run dev      # Lokaler Entwicklungsserver
npm test         # Automatisierte Tests (Vitest)
npm run build    # Produktions-Build inkl. Service Worker
```

### Neue Mathe-Themen hinzufügen
1. Neues Modul unter `src/modules/practice/` oder `src/modules/learn/` anlegen.
2. In `src/modules/registry.ts` registrieren.
3. Version in `package.json` erhöhen und auf `main` pushen – GitHub Actions baut und veröffentlicht das Update automatisch auf GitHub Pages, und installierte PWAs melden das Update direkt in der App (alle bestehenden Einstellungen und Fortschritte in IndexedDB bleiben erhalten).
