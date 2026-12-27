# LanaTimoHome

> **Regel für KI:** In diesem Projekt keine Emojis verwenden, weder in der App noch im Code.
> Für Symbole immer Lucide-Icons (`icon('name', 'sm')`) nutzen. Design-Regeln: `.agents/rules/ui-standards.md`.

Gemeinsames Alltags-Dashboard für Timo & Lana – läuft als PWA auf dem Wand-iPad und auf dem Handy.

**Live:** https://timol04.github.io/lanatimohome/

## Tech-Stack
- Reines HTML/CSS/JS, kein Build-Prozess
- [Supabase](https://supabase.com) für Login, Datenbank und Live-Synchronisation
- GitHub Pages als Hosting (Push auf `main` deployt automatisch, ca. 1 Minute)
- Zusätzlich als Panel in Home Assistant (siehe unten), aus denselben Dateien

## Aufbau

```
index.html            Lädt Bibliotheken und die App-Dateien (Reihenfolge wichtig)
styles.css            Design-System: Farben, Grössen-Skala, Milchglas, Bausteine, Animationen
assets/hintergrund.jpg  Hintergrundbild des Homescreens (später Fotos aus dem Album)
sw.js                 Service Worker (offline-fähig, immer zuerst Netz)
js/files.js           Liste aller Bibliotheken und App-Skripte (für sw.js und das HA-Panel) und die Sicherheitsregel (CSP)
js/theme-early.js     Setzt Hell/Dunkel vor dem ersten Zeichnen
vendor/               Bibliotheken lokal (Supabase, Lucide, Sortable), Herkunft und Prüfsummen in vendor/README.md
fonts/                Schrift Inter lokal (keine Anfrage an Google)
js/config.js          Feste Einstellungen: Supabase, Namen, Anbieter, Haltestelle, Zeiten
js/core.js            Grundbausteine: Daten-Baustein (createStore), Hinweise mit Rückgängig,
                      Detailansicht, Popups, Formularfelder, Hilfsfunktionen
js/widgets/*.js       Ein Widget pro Datei (Einkauf, To-Do, Notizen, Essen, Ämtli, …)
js/edit.js            Bearbeiten-Popup für alle Listen
js/dashboard.js       Homescreen: Info-Spalte (Uhr, Wetter, Abfahrten), Widget-Raster, Karussell,
                      Verschieben auch auf andere Seiten, Tageswechsel
js/screensaver.js     Fotos nach 5 Min., schwarz nach 30 Min.
js/main.js            Start und Login
lanatimo-panel.js     Einstieg in Home Assistant (panel_custom), lädt die App im HA-iframe
version.json          Version für das HA-Panel ("dev" = immer frisch laden, ha/deploy.sh setzt den Commit)
ha/deploy.sh          Holt den neusten Stand auf den Pi und kopiert nur die App-Dateien nach /config/www/lanatimo
supabase/             Datenbank-Schema, SQL-Skripte und Edge Function (Link-Scanner)
```

### Neues Widget hinzufügen
1. Datei `js/widgets/meinwidget.js` anlegen:
   ```js
   const meinStore = createStore({ table: 'meine_tabelle' });
   registerWidget({
     id: 'mein', pos: 15, title: 'Mein Widget', icon: 'star', color: 'var(--c-mein)',
     open: openMein, store: meinStore,
     renderContent: () => miniPlaceholder('star', 'Noch leer'),
     getPreview: () => `${meinStore.items.length} Einträge`
   });
   meinStore.onChange(() => { updateWidget('mein'); if (currentOverlay === 'mein') renderMein(); });
   ```
2. In `index.html` vor `js/edit.js` einbinden und in `js/files.js` an derselben Stelle ergänzen.
3. Farbe `--c-mein` in `styles.css` definieren.
4. Tabelle in Supabase anlegen (Policy und Realtime wie in `supabase/schema.sql`).

### Knöpfe und Aktionen (Sicherheit)
Kein `onclick="…"` im HTML. Knöpfe bekommen `data-do` (Aktion), `data-id` und optional `data-arg`,
ein zentraler Verteiler in `js/core.js` ruft die registrierte Funktion auf:
```js
registerAction('mein-delete', id => deleteMein(id));
html += `<button ${doAttrs('mein-delete', item.id)}>…</button>`;
```
So kann ein Text oder eine ID aus der Datenbank nie als Code laufen. Die Content-Security-Policy
(in `index.html` und `js/files.js`, beide gleich halten) erlaubt nur Skripte von der eigenen Adresse;
ein Inline-Handler würde gar nicht mehr ausgeführt. Neue externe Dienste in `connect-src` ergänzen.

`createStore` übernimmt Laden, Live-Synchronisation, Ändern mit Fehleranzeige (`store.patch`),
Hinzufügen (`store.insert`) und Löschen mit «Rückgängig» (`store.remove`).

## Supabase
- Schema aller Tabellen und Zugriffsregeln: `supabase/schema.sql` (+ `supabase/budget.sql`, `supabase/kochbuch.sql`)
- Live-Synchronisation für alle Tabellen: `supabase/realtime-aktivieren.sql`
- Zugriff hat nur, wer in `household_members` steht (Funktion `is_household()`).
- Registrierung neuer Benutzer ist im Supabase-Dashboard ausgeschaltet zu lassen.

## Lokal entwickeln
```bash
python3 -m http.server 8080
# → http://localhost:8080
```

## Änderungen veröffentlichen
```bash
git add -A
git commit -m "Beschreibung der Änderung"
git push origin main
```
Zum Anmelden bei GitHub am besten einmalig `gh auth login` (GitHub CLI) verwenden, statt den Token in die Remote-URL zu schreiben.
Nach dem Push deployt GitHub Actions automatisch: https://github.com/timol04/lanatimohome/actions

Wenn sich Dateien ändern, die der Service Worker zwischenspeichert, die Versionsnummer `CACHE` in `sw.js` erhöhen.

## Home Assistant (Panel)
Dieselbe App läuft als eigene Seite in Home Assistant unter `/lanatimo`. Dort erkennt sie das an `IN_HA`
(gesetzt von `lanatimo-panel.js`) und bekommt das `hass`-Objekt über `window.LTH` (`LTH.hass`, `LTH.onHass(fn)`).
Unterschiede im Panel: kein Service Worker, kein Browser-Verlauf für Ansichten und Popups (Schliessen mit
Zurück-Knopf, Escape oder Wischen vom linken Rand), «Neu laden» lädt die ganze HA-Seite, in schmaler Ansicht
gibt es oben einen Menü-Knopf für die HA-Seitenleiste.

Einmalig auf dem Pi (Terminal in Studio Code Server):
```bash
git clone https://github.com/timol04/lanatimohome /config/lanatimohome-repo
/config/lanatimohome-repo/ha/deploy.sh
```
In `configuration.yaml`, danach HA neu starten:
```yaml
panel_custom:
  - name: lanatimo-panel
    url_path: lanatimo
    sidebar_title: Lanatimo Home
    sidebar_icon: mdi:home-heart
    module_url: /local/lanatimo/lanatimo-panel.js?v=1
    embed_iframe: true
    require_admin: false
```
Bei jeder Änderung: `/config/lanatimohome-repo/ha/deploy.sh`, dann im Panel «Neu laden».
`deploy.sh` schreibt den Commit in `version.json`, alle Dateien werden mit `?v=<Commit>` geladen, darum kommt
keine alte Version aus dem Cache. Nur wenn sich `lanatimo-panel.js` selbst ändert, `?v=1` erhöhen und HA neu starten.
Achtung: Alles unter `/config/www` ist ohne HA-Anmeldung lesbar, darum kopiert das Skript nur die App-Dateien.
