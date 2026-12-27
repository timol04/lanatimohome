/* ============================================================
   Lanatimo Home – Machbarkeitstest (P1) für Home Assistant
   Wird von HA über panel_custom geladen (embed_iframe: true).
   Ändert nichts an der App, nur zum Testen.
   Version: 1
   ============================================================ */

const TEST_VERSION = 1;
const DEFAULT_ENTITY = 'input_boolean.test_schalter';
const SUPABASE_URL  = 'https://byzlrafovhigellwnyay.supabase.co';
const SUPABASE_ANON = 'sb_publishable_JOqg8swYCaQPhPmPjLpyJA_yZ9DquTx';   // öffentlicher Schlüssel, wie in js/config.js
const SUPABASE_JS   = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.min.js';
const LOG_KEY = 'lth_test_log';

// ── Protokoll (bleibt in localStorage, auch wenn HA das Panel entfernt) ──
function readLog() {
  try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; } catch (e) { return []; }
}
function log(msg) {
  const entries = readLog();
  entries.push({ t: new Date().toISOString(), msg: String(msg) });
  while (entries.length > 200) entries.shift();
  try { localStorage.setItem(LOG_KEY, JSON.stringify(entries)); } catch (e) { /* voll */ }
  window.dispatchEvent(new Event('lth-log'));
}
function fmtTime(iso) {
  return new Date(iso).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// Kleiner Baustein: Elemente nur mit textContent füllen (kein innerHTML mit fremden Daten)
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const STYLE = `
  :root { --bg:#0D0F12; --card:#1C1F24; --text:#F5F5F7; --muted:#8A8F98; --ok:#30d158; --bad:#ff453a; --warn:#ffd60a; --accent:#64d2ff; }
  html, body { margin:0; background:var(--bg); color:var(--text); font:15px/1.4 -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif; }
  lanatimo-test { display:block; min-height:100vh; }
  .lt-wrap { max-width:980px; margin:0 auto; padding:20px 16px 60px; display:grid; gap:14px; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); }
  .lt-head { grid-column:1 / -1; display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
  .lt-head h1 { font-size:22px; margin:0; flex:1; }
  .lt-card { background:var(--card); border-radius:16px; padding:14px 16px; }
  .lt-card h2 { font-size:15px; margin:0 0 10px; color:var(--accent); text-transform:uppercase; letter-spacing:.04em; }
  .lt-row { display:flex; justify-content:space-between; gap:10px; padding:4px 0; border-bottom:1px solid #2A2E35; }
  .lt-row:last-child { border-bottom:0; }
  .lt-row span:first-child { color:var(--muted); }
  .lt-row span:last-child { text-align:right; overflow-wrap:anywhere; }
  .ok { color:var(--ok); } .bad { color:var(--bad); } .warn { color:var(--warn); }
  button { font:inherit; background:#262a31; color:var(--text); border:0; border-radius:12px; padding:10px 14px; margin:6px 6px 0 0; cursor:pointer; }
  button.primary { background:var(--accent); color:#000; font-weight:600; }
  input { font:inherit; width:100%; box-sizing:border-box; background:#080A0C; color:var(--text); border:1px solid #2A2E35; border-radius:12px; padding:10px; margin-top:6px; }
  .lt-switch { font-size:28px; font-weight:700; margin:6px 0; }
  .lt-log { grid-column:1 / -1; max-height:320px; overflow:auto; font:12px/1.5 ui-monospace, Menlo, monospace; white-space:pre-wrap; }
  .lt-overlay { position:fixed; inset:0; background:rgba(0,0,0,.85); display:none; align-items:center; justify-content:center; z-index:10; }
  .lt-overlay.open { display:flex; }
  .lt-overlay .lt-card { max-width:420px; text-align:center; }
  #lth-probe { color: rgb(1, 2, 3); }
  .lt-safe { position:fixed; top:0; left:0; width:0; height:env(safe-area-inset-top, 0px); padding-bottom:env(safe-area-inset-bottom, 0px); }
`;

class LanatimoTest extends HTMLElement {
  constructor() {
    super();
    this._hass = null;
    this._narrow = false;
    this._panel = null;
    this._updates = 0;
    this._lastStateObj = null;
    this._pendingToggle = null;
    this._db = null;
    this._rendered = false;
  }

  // ── Von HA gesetzte Eigenschaften ──
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    this._updates++;
    this._lastUpdate = new Date();
    if (first) log(`hass erhalten (Benutzer: ${hass?.user?.name ?? '?'})`);
    const st = hass?.states?.[this.entityId];
    if (st !== this._lastStateObj) {
      if (this._lastStateObj && st) log(`Live-Update: ${this.entityId} = ${st.state}`);
      if (this._pendingToggle && st && st.state !== this._pendingToggle.from) {
        log(`Schalten bestätigt nach ${Date.now() - this._pendingToggle.t} ms`);
        this._pendingToggle = null;
      }
      this._lastStateObj = st;
    }
    this.update();
  }
  get hass() { return this._hass; }
  set narrow(n) { if (n !== this._narrow) log(`narrow = ${n}`); this._narrow = n; this.update(); }
  set panel(p) { this._panel = p; this.update(); }
  set route(r) { this._route = r; }

  get entityId() { return this._panel?.config?.entity || DEFAULT_ENTITY; }

  connectedCallback() {
    log(`Panel eingehängt (Test-Version ${TEST_VERSION})`);
    if (!this._rendered) this.render();
    this._onVis = () => log(`Sichtbarkeit: ${document.visibilityState}`);
    this._onPop = e => { log(`popstate (state: ${JSON.stringify(e.state)})`); this.closeOverlay(true); };
    this._onLog = () => this.renderLog();
    document.addEventListener('visibilitychange', this._onVis);
    window.addEventListener('popstate', this._onPop);
    window.addEventListener('lth-log', this._onLog);
    window.addEventListener('pagehide', this._onHide = () => log('pagehide (iframe wird verlassen)'));
  }

  disconnectedCallback() {
    log('Panel entfernt (disconnectedCallback)');
    document.removeEventListener('visibilitychange', this._onVis);
    window.removeEventListener('popstate', this._onPop);
    window.removeEventListener('lth-log', this._onLog);
    window.removeEventListener('pagehide', this._onHide);
  }

  // ── Aufbau ──
  render() {
    this._rendered = true;
    if (!document.getElementById('lth-test-style')) {
      document.head.append(h('style', { id: 'lth-test-style' }, STYLE));
    }
    const v = id => h('span', { id });
    const row = (label, id) => h('div', { class: 'lt-row' }, h('span', {}, label), v(id));

    this.replaceChildren(
      h('div', { class: 'lt-wrap' },
        h('div', { class: 'lt-head' },
          h('h1', {}, 'Lanatimo Home – Machbarkeitstest'),
          h('button', { onclick: () => location.reload() }, 'Neu laden')
        ),

        h('div', { class: 'lt-card' },
          h('h2', {}, '1 Umgebung'),
          row('Im iframe', 'lt-iframe'),
          row('document-Zugriff', 'lt-docaccess'),
          row('Eigenes CSS greift', 'lt-css'),
          row('Ursprung', 'lt-origin'),
          row('Sicherer Kontext (HTTPS)', 'lt-secure'),
          row('Zwischenablage-API', 'lt-clipapi'),
          row('Abstand oben (safe-area)', 'lt-safe'),
          row('narrow', 'lt-narrow'),
          row('Gerät', 'lt-ua'),
          h('div', { class: 'lt-safe', id: 'lt-safe-probe' }),
          h('div', { id: 'lth-probe', hidden: '' })
        ),

        h('div', { class: 'lt-card' },
          h('h2', {}, '2 hass und Live-Updates'),
          row('hass erhalten', 'lt-hass'),
          row('Benutzer', 'lt-user'),
          row('Admin', 'lt-admin'),
          row('HA-Version', 'lt-haver'),
          row('Anzahl Entities', 'lt-count'),
          row('hass-Updates seit Start', 'lt-updates'),
          row('Letztes Update', 'lt-last'),
          row('Panel-Konfiguration', 'lt-config')
        ),

        h('div', { class: 'lt-card' },
          h('h2', {}, '3 Schalten (callService)'),
          h('div', { id: 'lt-entity', class: 'lt-row' }),
          h('div', { id: 'lt-switch', class: 'lt-switch' }, '–'),
          h('button', { class: 'primary', onclick: () => this.toggle() }, 'Umschalten'),
          h('div', { id: 'lt-switch-msg' })
        ),

        h('div', { class: 'lt-card' },
          h('h2', {}, '4 Supabase-Login'),
          row('Bibliothek', 'lt-sb-lib'),
          row('Sitzung', 'lt-sb-session'),
          row('Daten lesen (Einkauf)', 'lt-sb-data'),
          row('Live-Verbindung', 'lt-sb-rt'),
          h('form', { id: 'lt-sb-form', onsubmit: e => { e.preventDefault(); this.sbLogin(); } },
            h('input', { id: 'lt-sb-email', type: 'email', placeholder: 'E-Mail', autocomplete: 'username' }),
            h('input', { id: 'lt-sb-pw', type: 'password', placeholder: 'Passwort', autocomplete: 'current-password' }),
            h('button', { class: 'primary', type: 'submit' }, 'Anmelden'),
            h('button', { type: 'button', onclick: () => this.sbLogout() }, 'Abmelden')
          ),
          h('div', { id: 'lt-sb-msg' })
        ),

        h('div', { class: 'lt-card' },
          h('h2', {}, '5 Zurück-Geste'),
          h('div', {}, 'Ansicht öffnen, dann mit der Zurück-Geste oder der Zurück-Taste schliessen. Richtig ist: nur die Ansicht schliesst, das Panel bleibt.'),
          h('button', { class: 'primary', onclick: () => this.openOverlay() }, 'Ansicht öffnen'),
          row('history.length', 'lt-histlen')
        ),

        h('div', { class: 'lt-card' },
          h('h2', {}, '6 HA-Menü'),
          h('div', {}, 'Vor allem auf dem iPhone (schmale Ansicht) testen. Welcher Knopf öffnet die HA-Seitenleiste?'),
          h('button', { onclick: () => this.menu('A') }, 'Menü A (am Panel)'),
          h('button', { onclick: () => this.menu('B') }, 'Menü B (am iframe)'),
          h('button', { onclick: () => this.menu('C') }, 'Menü C (an HA)'),
          h('div', { id: 'lt-menu-msg' })
        ),

        h('div', { class: 'lt-card' },
          h('h2', {}, '7 Kopieren ohne HTTPS'),
          h('div', {}, 'Kopiert «LTH-TEST-12345». Danach in ein Feld einfügen und schauen, ob es ankommt.'),
          h('button', { class: 'primary', onclick: () => this.copyTest() }, 'Kopieren'),
          h('input', { placeholder: 'Hier einfügen zum Prüfen' }),
          h('div', { id: 'lt-copy-msg' })
        ),

        h('div', { class: 'lt-card lt-log' },
          h('h2', {}, '8 Protokoll (bleibt gespeichert)'),
          h('button', { onclick: () => { localStorage.removeItem(LOG_KEY); log('Protokoll gelöscht'); } }, 'Protokoll löschen'),
          h('button', { onclick: () => this.copyLog() }, 'Protokoll kopieren'),
          h('div', { id: 'lt-log' })
        )
      ),
      h('div', { class: 'lt-overlay', id: 'lt-overlay' },
        h('div', { class: 'lt-card' },
          h('h2', {}, 'Test-Ansicht'),
          h('p', {}, 'Jetzt die Zurück-Geste (vom linken Rand wischen) oder die Zurück-Taste probieren.'),
          h('button', { onclick: () => this.closeOverlay(false) }, 'Schliessen')
        )
      )
    );

    this.checkEnvironment();
    this.renderLog();
    this.initSupabase();
  }

  set(id, text, cls = '') {
    const el = document.getElementById(id) || this.querySelector('#' + id);
    if (!el) return;
    el.textContent = text;
    el.className = cls;
  }

  checkEnvironment() {
    const inFrame = window.top !== window;
    this.set('lt-iframe', inFrame ? 'ja' : 'nein', inFrame ? 'ok' : 'warn');
    const docOk = !!document.getElementById('lth-probe');
    this.set('lt-docaccess', docOk ? 'ok (getElementById findet das Panel)' : 'NEIN', docOk ? 'ok' : 'bad');
    const probe = this.querySelector('#lth-probe');
    const cssOk = probe && getComputedStyle(probe).color === 'rgb(1, 2, 3)';
    this.set('lt-css', cssOk ? 'ja' : 'nein', cssOk ? 'ok' : 'bad');
    this.set('lt-origin', location.origin);
    this.set('lt-secure', window.isSecureContext ? 'ja' : 'nein (http)', window.isSecureContext ? 'ok' : 'warn');
    const clip = !!navigator.clipboard?.writeText;
    this.set('lt-clipapi', clip ? 'vorhanden' : 'fehlt', clip ? 'ok' : 'warn');
    const sp = this.querySelector('#lt-safe-probe');
    this.set('lt-safe', sp ? `${sp.offsetHeight} px oben` : '?');
    this.set('lt-ua', navigator.userAgent);
    log(`Umgebung: iframe=${inFrame}, document=${docOk}, css=${cssOk}, https=${window.isSecureContext}, clipboard=${clip}`);
  }

  update() {
    if (!this._rendered) return;
    const hass = this._hass;
    this.set('lt-narrow', String(this._narrow));
    this.set('lt-hass', hass ? 'ja' : 'noch nicht', hass ? 'ok' : 'bad');
    this.set('lt-config', JSON.stringify(this._panel?.config ?? {}));
    if (!hass) return;
    this.set('lt-user', hass.user?.name ?? '?');
    this.set('lt-admin', hass.user?.is_admin ? 'ja' : 'nein', hass.user?.is_admin ? 'warn' : 'ok');
    this.set('lt-haver', hass.config?.version ?? '?');
    this.set('lt-count', String(Object.keys(hass.states || {}).length));
    this.set('lt-updates', String(this._updates));
    this.set('lt-last', this._lastUpdate.toLocaleTimeString('de-CH'));
    this.set('lt-histlen', String(history.length));

    const st = hass.states?.[this.entityId];
    const ent = this.querySelector('#lt-entity');
    if (ent) ent.replaceChildren(h('span', {}, 'Entity'), h('span', {}, this.entityId));
    if (!st) {
      this.set('lt-switch', 'Entity nicht gefunden', 'bad');
    } else {
      const name = st.attributes?.friendly_name || this.entityId;
      const label = st.state === 'on' ? 'AN' : st.state === 'off' ? 'AUS' : st.state;
      this.set('lt-switch', `${name}: ${label}`, st.state === 'on' ? 'ok' : st.state === 'off' ? '' : 'warn');
    }
  }

  // ── 3 Schalten ──
  async toggle() {
    const hass = this._hass;
    const st = hass?.states?.[this.entityId];
    if (!st) { this.set('lt-switch-msg', 'Entity nicht gefunden', 'bad'); return; }
    const [domain] = this.entityId.split('.');
    if (!['input_boolean', 'light', 'switch'].includes(domain)) { this.set('lt-switch-msg', 'Domain nicht erlaubt', 'bad'); return; }
    this._pendingToggle = { t: Date.now(), from: st.state };
    this.set('lt-switch-msg', 'Sende…');
    try {
      await hass.callService(domain, 'toggle', { entity_id: this.entityId });
      this.set('lt-switch-msg', `callService ok nach ${Date.now() - this._pendingToggle.t} ms, warte auf Live-Update…`, 'ok');
      log('callService toggle gesendet');
    } catch (e) {
      this._pendingToggle = null;
      this.set('lt-switch-msg', `Fehler: ${e?.message || e?.code || e}`, 'bad');
      log(`callService Fehler: ${e?.message || e?.code || e}`);
    }
  }

  // ── 4 Supabase ──
  async initSupabase() {
    try {
      if (!window.supabase) await loadScript(SUPABASE_JS);
      this._db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);
      this.set('lt-sb-lib', 'geladen', 'ok');
    } catch (e) {
      this.set('lt-sb-lib', 'konnte nicht geladen werden', 'bad');
      log('Supabase-Bibliothek nicht geladen');
      return;
    }
    this._db.auth.onAuthStateChange((event, session) => {
      log(`Supabase: ${event}`);
      this.showSession(session);
    });
    const { data: { session } } = await this._db.auth.getSession();
    log(session ? `Supabase-Sitzung beim Start vorhanden (${session.user.email})` : 'Supabase: keine Sitzung beim Start');
    this.showSession(session);
  }

  async showSession(session) {
    if (!session) {
      this.set('lt-sb-session', 'nicht angemeldet', 'warn');
      this.set('lt-sb-data', '–');
      this.set('lt-sb-rt', '–');
      this.stopRealtime();
      return;
    }
    const exp = session.expires_at ? new Date(session.expires_at * 1000).toLocaleTimeString('de-CH') : '?';
    this.set('lt-sb-session', `${session.user.email} (Token bis ${exp})`, 'ok');
    const { count, error } = await this._db.from('shopping_items').select('id', { count: 'exact', head: true });
    if (error) this.set('lt-sb-data', `Fehler: ${error.message}`, 'bad');
    else this.set('lt-sb-data', `${count} Einträge`, count > 0 ? 'ok' : 'warn');
    this.startRealtime();
  }

  startRealtime() {
    if (this._chan) return;
    this._chan = this._db.channel('lth_test_shopping')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items' }, p => {
        this.set('lt-sb-rt', `Änderung empfangen (${p.eventType}) ${new Date().toLocaleTimeString('de-CH')}`, 'ok');
        log(`Supabase Live: ${p.eventType} in shopping_items`);
      })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') this.set('lt-sb-rt', 'verbunden, warte auf Änderung', 'ok');
        else if (status !== 'CLOSED') this.set('lt-sb-rt', status, 'warn');
        log(`Supabase Live-Status: ${status}`);
      });
  }
  stopRealtime() {
    if (this._chan) { this._db.removeChannel(this._chan); this._chan = null; }
  }

  async sbLogin() {
    const email = this.querySelector('#lt-sb-email').value.trim();
    const password = this.querySelector('#lt-sb-pw').value;
    if (!email || !password) { this.set('lt-sb-msg', 'Bitte E-Mail und Passwort eingeben', 'bad'); return; }
    this.set('lt-sb-msg', 'Melde an…');
    const { error } = await this._db.auth.signInWithPassword({ email, password });
    if (error) { this.set('lt-sb-msg', `Fehler: ${error.message}`, 'bad'); log(`Supabase-Login Fehler: ${error.message}`); }
    else { this.set('lt-sb-msg', 'Angemeldet', 'ok'); this.querySelector('#lt-sb-pw').value = ''; }
  }
  async sbLogout() {
    await this._db?.auth.signOut();
    this.set('lt-sb-msg', 'Abgemeldet');
  }

  // ── 5 Zurück-Geste (gleiches Prinzip wie pushNav/popNav in core.js) ──
  openOverlay() {
    const before = history.length;
    try {
      history.pushState({ lthTest: Date.now() }, '');
    } catch (e) {
      log(`pushState Fehler: ${e.message}`);
    }
    this.querySelector('#lt-overlay').classList.add('open');
    log(`Ansicht geöffnet, history.length vorher ${before}, nachher ${history.length}, Adresse ${location.href}`);
    this.update();
  }
  closeOverlay(fromNav) {
    const ov = this.querySelector('#lt-overlay');
    if (!ov?.classList.contains('open')) return;
    ov.classList.remove('open');
    log(fromNav ? 'Ansicht durch Zurück-Geste geschlossen' : 'Ansicht mit Knopf geschlossen');
    if (!fromNav) history.back();
    setTimeout(() => this.update(), 300);
  }

  // ── 6 HA-Menü ──
  menu(variant) {
    const ev = () => new Event('hass-toggle-menu', { bubbles: true, composed: true });
    try {
      if (variant === 'A') this.dispatchEvent(ev());
      if (variant === 'B') {
        if (!window.frameElement) throw new Error('kein iframe');
        window.frameElement.dispatchEvent(ev());
      }
      if (variant === 'C') {
        const ha = window.parent.document.querySelector('home-assistant');
        if (!ha) throw new Error('home-assistant nicht gefunden');
        ha.dispatchEvent(ev());
      }
      this.set('lt-menu-msg', `Menü ${variant} ausgelöst. Hat sich die Seitenleiste geöffnet?`);
      log(`Menü-Ereignis ${variant} ausgelöst`);
    } catch (e) {
      this.set('lt-menu-msg', `Menü ${variant}: ${e.message}`, 'bad');
      log(`Menü ${variant} Fehler: ${e.message}`);
    }
  }

  // ── 7 Kopieren: zuerst Zwischenablage-API, sonst Ausweichweg über ein Textfeld ──
  async copyTest() {
    const text = 'LTH-TEST-12345';
    const res = await copyText(text);
    this.set('lt-copy-msg', `Weg: ${res}`, res.startsWith('fehlgeschlagen') ? 'bad' : 'ok');
    log(`Kopieren: ${res}`);
  }
  async copyLog() {
    const text = readLog().map(e => `${fmtTime(e.t)}  ${e.msg}`).join('\n');
    const res = await copyText(text);
    log(`Protokoll kopieren: ${res}`);
  }

  renderLog() {
    const el = this.querySelector('#lt-log');
    if (!el) return;
    el.textContent = readLog().slice().reverse().map(e => `${fmtTime(e.t)}  ${e.msg}`).join('\n');
  }
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return 'Zwischenablage-API'; } catch (e) { /* weiter mit Ausweichweg */ }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px;';
  document.body.append(ta);
  ta.focus();
  ta.select();
  ta.setSelectionRange(0, text.length);   // nötig auf iOS
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok ? 'Ausweichweg (execCommand)' : 'fehlgeschlagen';
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.append(s);
  });
}

if (!customElements.get('lanatimo-test')) customElements.define('lanatimo-test', LanatimoTest);
