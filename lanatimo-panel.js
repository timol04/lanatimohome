/* ============================================================
   LanaTimoHome – lanatimo-panel.js
   Einstieg in Home Assistant. Wird über panel_custom geladen
   (embed_iframe: true, siehe README). Auf GitHub Pages ungenutzt.

   Baut im iframe von HA das Gerüst der App auf, lädt styles.css,
   die Bibliotheken und alle App-Skripte (Liste in js/files.js)
   und reicht das hass-Objekt von HA an die App weiter.
   ============================================================ */

// Ordner dieser Datei, z.B. http://homeassistant.local:8123/local/lanatimo/
// Alle Pfade absolut darauf bauen: im iframe zeigt location auf die HA-Seite, nicht auf diesen Ordner.
const BASE = new URL('./', import.meta.url);

// Schnittstelle zur App. js/core.js erkennt daran, dass die App in HA läuft (IN_HA).
const LTH = window.LTH || (window.LTH = {
  env: 'ha',
  hass: null,         // aktuelles hass-Objekt von HA
  narrow: false,      // schmale Ansicht (Handy), HA-Seitenleiste ist dann versteckt
  config: {},         // config: aus der configuration.yaml
  listeners: [],
  // Widgets melden sich hier für Zustandsänderungen an
  onHass(fn) {
    this.listeners.push(fn);
    if (this.hass) fn(this.hass);
  },
  emit(hass) {
    this.listeners.forEach(fn => { try { fn(hass); } catch (e) { console.error(e); } });
  },
  toggleMenu() {}     // öffnet die HA-Seitenleiste, wird vom Panel-Element gesetzt
});

function addScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Konnte ${src} nicht laden`));
    document.head.append(s);
  });
}

// Ein Fehler hier ist nicht fatal: das Ereignis kommt auch, wenn nur die Schrift (@import) fehlt
function addCss(href) {
  return new Promise(resolve => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = href;
    l.onload = resolve;
    l.onerror = () => { console.warn(`Stylesheet nicht vollständig geladen: ${href}`); resolve(); };
    document.head.append(l);
  });
}

// Version aus version.json (schreibt ha/deploy.sh). Steht dort "dev", wird jedes Mal frisch geladen.
async function appVersion() {
  try {
    const res = await fetch(new URL('version.json', BASE), { cache: 'no-store' });
    const { v } = await res.json();
    if (v && v !== 'dev') return String(v);
  } catch (e) {
    console.warn('version.json fehlt, lade ohne Cache', e);
  }
  return 'dev-' + Date.now();
}

let bootPromise = null;
async function boot() {
  const q = '?v=' + encodeURIComponent(await appVersion());
  const url = path => new URL(path + q, BASE).href;

  document.documentElement.lang = 'de';
  document.documentElement.classList.add('in-ha');   // styles.css: keine doppelten Ränder für Notch/Home-Leiste
  try {
    const t = localStorage.getItem('theme');
    if (t) document.documentElement.setAttribute('data-theme', t);
  } catch (e) { /* kein Speicher */ }

  await addScript(url('js/files.js'));

  // Ab hier gilt dieselbe Sicherheitsregel wie auf GitHub Pages: nur Skripte von diesem Server,
  // Verbindungen nur zu den bekannten Diensten. HA selbst läuft im Elternfenster und ist nicht betroffen.
  const csp = document.createElement('meta');
  csp.httpEquiv = 'Content-Security-Policy';
  csp.content = self.LTH_CSP;
  document.head.prepend(csp);
  const ref = document.createElement('meta');
  ref.name = 'referrer';
  ref.content = 'no-referrer';
  document.head.prepend(ref);

  await addCss(url('styles.css'));
  for (const lib of self.LTH_LIBS) await addScript(url(lib));
  for (const file of self.LTH_FILES) await addScript(url(file));
}

class LanatimoPanel extends HTMLElement {
  set hass(hass) {
    LTH.hass = hass;
    LTH.emit(hass);
    this.start();
  }
  set narrow(narrow) {
    LTH.narrow = !!narrow;
    document.body.classList.toggle('ha-narrow', LTH.narrow);
  }
  set panel(panel) {
    LTH.config = panel?.config || {};
  }

  connectedCallback() {
    this.style.display = 'none';
    // Im Test (P1) hat das Ereignis am Panel-Element die HA-Seitenleiste geöffnet
    LTH.toggleMenu = () => this.dispatchEvent(new Event('hass-toggle-menu', { bubbles: true, composed: true }));
    if (LTH.hass) this.start();
  }

  disconnectedCallback() {
    this._started = false;
    try { window.stopDashboard?.(); } catch (e) { console.error(e); }
  }

  async start() {
    if (this._started) return;
    this._started = true;
    if (!document.getElementById('app')) {
      document.body.insertAdjacentHTML('beforeend', '<div id="app"><div class="boot-screen">Wird geladen…</div></div>');
    }
    try {
      bootPromise ||= boot();
      await bootPromise;
      await window.startApp();
    } catch (e) {
      console.error('LanaTimoHome konnte nicht starten', e);
      bootPromise = null;
      this._started = false;
      const app = document.getElementById('app');
      if (app) {
        app.textContent = '';
        const box = document.createElement('div');
        box.className = 'boot-screen';
        box.style.cssText = 'display:flex;align-items:center;justify-content:center;height:100vh;color:#8A8F98;font-family:system-ui;text-align:center;padding:20px';
        box.textContent = `LanaTimoHome konnte nicht geladen werden: ${e.message}`;
        app.append(box);
      }
    }
  }
}

if (!customElements.get('lanatimo-panel')) customElements.define('lanatimo-panel', LanatimoPanel);
