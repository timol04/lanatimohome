/* ============================================================
   LanaTimoHome – files.js
   Alle Bibliotheken und App-Skripte in Ladereihenfolge
   (config → core → widgets → dashboard → main).
   Genutzt von sw.js (Offline-Cache) und lanatimo-panel.js (Home Assistant).
   index.html lädt dieselben Dateien als <script>-Tags: dort mitpflegen.
   ============================================================ */

// Bibliotheken liegen lokal in vendor/ (Herkunft und Prüfsummen: vendor/README.md)
self.LTH_LIBS = [
  'vendor/supabase-2.117.2.js',
  'vendor/lucide-1.48.0.min.js',
  'vendor/sortable-1.15.7.min.js',
  'vendor/qrcode-generator-2.0.4.js'
];

// Im HA-Panel absolute Adressen (mit Version) liefern. Grund: Browser und HA-App behalten
// lanatimo-panel.js lange im Cache, und ältere Fassungen davon laden LTH_LIBS ohne Pfad-Umbau.
// Relativ würden sie auf die HA-Seite statt auf /local/lanatimo/ zeigen.
if (typeof document !== 'undefined' && document.currentScript && self.LTH?.env === 'ha') {
  const src = new URL(document.currentScript.src);
  self.LTH_LIBS = self.LTH_LIBS.map(f => new URL('../' + f + src.search, src).href);
}

// Content-Security-Policy. Steht gleich in index.html (meta), das HA-Panel setzt sie über lanatimo-panel.js.
self.LTH_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self'; connect-src 'self' https://byzlrafovhigellwnyay.supabase.co wss://byzlrafovhigellwnyay.supabase.co https://api.open-meteo.com https://transport.opendata.ch https://corsproxy.io https://api.allorigins.win; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";

self.LTH_FILES = [
  'js/config.js',
  'js/core.js',
  'js/widgets/shopping.js',
  'js/widgets/todo.js',
  'js/widgets/info.js',
  'js/widgets/countdowns.js',
  'js/widgets/notes.js',
  'js/widgets/food.js',
  'js/widgets/recipes.js',
  'js/widgets/chores.js',
  'js/widgets/packages.js',
  'js/widgets/wishlist.js',
  'js/widgets/budget.js',
  'js/trash-calendar.js',
  'js/widgets/trash.js',
  'js/edit.js',
  'js/dashboard.js',
  'js/screensaver.js',
  'js/main.js'
];

// Sicherheitsregel im HA-Panel setzen (auch wenn eine ältere lanatimo-panel.js aus dem Cache läuft)
if (typeof document !== 'undefined' && self.LTH?.env === 'ha' && !document.querySelector('meta[http-equiv="Content-Security-Policy"]')) {
  const csp = document.createElement('meta');
  csp.httpEquiv = 'Content-Security-Policy';
  csp.content = self.LTH_CSP;
  document.head.prepend(csp);
  const ref = document.createElement('meta');
  ref.name = 'referrer';
  ref.content = 'no-referrer';
  document.head.prepend(ref);
}
