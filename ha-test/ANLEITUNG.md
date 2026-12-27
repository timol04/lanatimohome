# Machbarkeitstest (P1): Test-Panel in Home Assistant

Nur ein Test-Panel. Die bestehende App und das Repo sind unverändert.

## 1. Datei auf den Pi

| Datei | Ziel auf dem Pi | Adresse in HA |
|---|---|---|
| `lanatimo-test.js` | `/config/www/lanatimo-test/lanatimo-test.js` | `/local/lanatimo-test/lanatimo-test.js` |

Mit Studio Code Server: im Explorer links den Ordner `www` öffnen (gibt es ihn nicht, unter `/config` anlegen), darin den Ordner `lanatimo-test` anlegen und die Datei per Drag & Drop hineinziehen.

Hinweis: Wenn `/config/www` neu angelegt wurde, braucht HA einen Neustart, bevor `/local/` funktioniert. Der Neustart in Schritt 3 deckt das ab.

## 2. Eintrag in `configuration.yaml`

```yaml
panel_custom:
  - name: lanatimo-test
    url_path: lanatimo-test
    sidebar_title: Lanatimo Test
    sidebar_icon: mdi:test-tube
    module_url: /local/lanatimo-test/lanatimo-test.js?v=1
    embed_iframe: true
    require_admin: false
    config:
      entity: input_boolean.test_schalter
```

- `name` muss genau `lanatimo-test` heissen (so heisst das Element in der Datei).
- Gibt es schon einen Block `panel_custom:`, nur den Teil ab `- name:` darunter einfügen.
- Wenn du die Datei später änderst: `?v=1` auf `?v=2` erhöhen und HA neu starten.

## 3. Schritte in Home Assistant

1. **Schalter-Helfer anlegen:** Einstellungen → Geräte & Dienste → Helfer → Helfer erstellen → Schalter. Name «Test Schalter». Prüfen, dass die Entity-ID `input_boolean.test_schalter` ist (sonst in `config: entity:` anpassen).
2. **Konfiguration prüfen:** Entwicklerwerkzeuge → YAML → Konfiguration prüfen.
3. **HA neu starten:** Entwicklerwerkzeuge → YAML → Neu starten (bzw. Einstellungen → System → Neu starten).
4. **Öffnen:** In der Seitenleiste erscheint «Lanatimo Test», oder direkt `http://homeassistant.local:8123/lanatimo-test`.
5. **Auf dem Wand-Tablet:** In der HA-App zuerst normal öffnen (ohne Kiosk-Modus), danach im Kiosk-Modus mit `/lanatimo-test` als Startseite testen. Falls das Panel leer bleibt oder alt aussieht: App-Einstellungen → Companion App → Debugging → Frontend-Cache zurücksetzen.

## 4. Was das Test-Panel zeigt

Acht Karten: Umgebung, hass und Live-Updates, Schalten, Supabase-Login, Zurück-Geste, HA-Menü, Kopieren ohne HTTPS, Protokoll. Das Protokoll bleibt gespeichert (auch wenn HA das Panel entfernt) und lässt sich mit «Protokoll kopieren» als Text zurückschicken.

Supabase: Für den Test lädt das Panel supabase-js 2.117.2 vom CDN (wie die App heute). Im echten Umbau kommt es lokal (Plan, S2).

## 5. Test-Checkliste

Bitte auf dem **Wand-Tablet (HA-App)** und wenn möglich auf dem **iPhone (HA-App)** und einem **Computer-Browser**. Pro Punkt reicht ok / nicht ok / was passiert ist.

1. **Umgebung (Karte 1):** «Im iframe» = ja, «document-Zugriff» = ok, «Eigenes CSS greift» = ja. Ursprung und «Sicherer Kontext» notieren (erwartet: nein, weil http).
2. **hass kommt an (Karte 2):** «hass erhalten» = ja, Benutzer, Admin ja/nein, HA-Version, Anzahl Entities stimmen.
3. **Live-Updates:** Den Test-Schalter in einem anderen Fenster (HA-Übersicht oder Handy) umschalten. Wechselt die Anzeige in Karte 3 von selbst? Zählt «hass-Updates seit Start» hoch?
4. **callService (Karte 3):** «Umschalten» drücken. Kommt «callService ok», wechselt der Zustand, und steht im Protokoll «Schalten bestätigt nach … ms»? Wert notieren.
5. **Supabase-Login (Karte 4):** Mit deinem Konto anmelden. «Sitzung» zeigt deine E-Mail, «Daten lesen» zeigt die Anzahl Einkaufs-Einträge (nicht 0), «Live-Verbindung» = verbunden. Dann auf dem Handy in der normalen App etwas in den Einkauf eintragen: erscheint «Änderung empfangen»? (Den Testeintrag danach wieder löschen.)
6. **Login bleibt:** HA-App ganz schliessen und neu öffnen, danach das iPad neu starten. Steht in Karte 4 weiterhin deine E-Mail, ohne neu anzumelden?
7. **Zurück-Geste (Karte 5):** «Ansicht öffnen», dann vom linken Rand wischen (bzw. im Browser die Zurück-Taste). Richtig: nur die Test-Ansicht schliesst. Nicht ok: HA wechselt die Seite, die Seitenleiste öffnet sich oder das Panel lädt neu. Auch einmal mit dem Knopf «Schliessen» probieren.
8. **Kopieren (Karte 7):** «Kopieren», dann ins Feld darunter einfügen. Welcher «Weg» steht da, und kommt «LTH-TEST-12345» an?
9. **HA-Menü (Karte 6):** Auf dem iPhone und am Computer bei schmalem Fenster: Welcher der Knöpfe A, B, C öffnet die HA-Seitenleiste? Im Kiosk-Modus ist das egal.
10. **Lange im Hintergrund:** Panel offen lassen, dann mindestens 30 Minuten etwas anderes (andere HA-Seite, andere App oder Bildschirm aus), danach zurück. Ist das Panel noch da oder leer? Schaltet der Test-Schalter noch? Im Protokoll nach «Panel entfernt», «Panel eingehängt» und «Sichtbarkeit» schauen.
11. **Protokoll zurückschicken:** «Protokoll kopieren» und den Text hier in den Chat einfügen.

## 6. Supabase: eigenes Konto «Wand» (nur Beschreibung, noch nichts ausführen)

`is_household()` prüft nur, ob die angemeldete Person in der Tabelle `household_members` steht. Ein drittes Konto ist dafür kein Problem, es braucht zwei Schritte im Supabase-Dashboard:

1. **Benutzer anlegen:** Authentication → Users → «Add user» → «Create new user». E-Mail z. B. `wand@…` (eine Adresse, die dir gehört, z. B. mit `+wand`), ein langes Passwort, «Auto Confirm User» anhaken. Das geht auch bei ausgeschalteter Registrierung, weil du ihn als Admin anlegst.
2. **Zum Haushalt hinzufügen:** SQL Editor:
   ```sql
   insert into public.household_members (user_id)
   select id from auth.users where email = 'wand@…';
   ```

Damit sieht das Konto alle Listen und die Screensaver-Fotos, mit denselben Regeln wie Timo und Lana.

Was sich dabei in der App ändert (für einen späteren Schritt, nicht im Test):
- **Name:** Die App leitet den Namen aus dem Teil vor dem @ ab. Ohne Eintrag in `PEOPLE` (`js/config.js`) heisst das Tablet z. B. «Wand» bzw. so wie die Adresse beginnt. Begrüssung wird «Guten Tag, Wand».
- **Ämtli:** «Meine Ämtli» zählt nur Aufgaben für Timo oder Lana, auf dem Tablet wären es immer 0. Sinnvoll wäre dort «alle offenen Ämtli».
- **Notizen:** Alle Notizen gelten als «neu», weil keine vom Tablet stammt. Ungelesen-Stand ist ohnehin pro Gerät.
- **Autor:** Was am Tablet eingetragen wird, steht als «Von Wand» drin statt von Timo oder Lana.

Pro eigenes Konto: Wird das Tablet gestohlen oder das Passwort bekannt, sperrst du nur «Wand», nicht dein Konto, und in den Daten sieht man, was vom Tablet kam. Contra: die vier kleinen Anpassungen oben. Für den Machbarkeitstest kannst du einfach dein eigenes Konto nehmen.
