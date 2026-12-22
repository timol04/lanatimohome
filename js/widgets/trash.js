/* ── Abfall ────────────────────────────────────────────────────
   Daten: js/trash-calendar.js (Allschwil, alle 4 Sektoren)
   Unser Sektor: TRASH_SECTOR in js/config.js
   ──────────────────────────────────────────────────────────── */
const TRASH_TYPES = {
  K: { label: 'Kehricht / Sperrgut', short: 'Kehricht', icon: 'trash-2' },
  B: { label: 'Bioabfall', short: 'Bio', icon: 'leaf' },
  P: { label: 'Papier / Karton', short: 'Papier', icon: 'newspaper' },
  U: { label: 'Kunststoff', short: 'Kunststoff', icon: 'recycle' },
  M: { label: 'Metall', short: 'Metall', icon: 'cylinder' },
  R: { label: 'Schredderdienst', short: 'Schredder', icon: 'trees' },
  S: { label: 'Sonderabfallsammeltag', short: 'Sonderabfall', icon: 'flask-conical' },
  H: { label: 'Bring- und Holtag', short: 'Bring/Holtag', icon: 'repeat' }
};
const TRASH_ORDER = Object.keys(TRASH_TYPES);
const TRASH_PAGE_DAYS = 84; // Detailansicht zeigt 12 Wochen, «Mehr anzeigen» je 12 weitere

let trashViewSector = TRASH_SECTOR;
let trashViewDays = TRASH_PAGE_DAYS;

// Abfuhren an einem Tag für einen Sektor, z.B. ['K', 'B']
function trashTypesOn(iso, sector = TRASH_SECTOR) {
  const tokens = (TRASH_CALENDAR[iso] || '').split(' ').filter(Boolean);
  const types = new Set();
  for (const t of tokens) {
    const type = t[0];
    if (!TRASH_TYPES[type]) continue;            // X / XK sind Hinweise, keine Abfuhr
    const sectors = t.slice(1);
    if (!sectors || sectors.includes(String(sector))) types.add(type);
  }
  return TRASH_ORDER.filter(t => types.has(t));
}

function trashNoteOn(iso) {
  const tokens = (TRASH_CALENDAR[iso] || '').split(' ');
  const holiday = TRASH_HOLIDAYS[iso];
  if (tokens.includes('X')) return holiday ? `${holiday} · keine Abfuhr` : 'Keine Abfuhr';
  if (tokens.includes('XK')) return 'Keine Kehrichtabfuhr';
  return holiday || '';
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

// Tage ab heute mit Abfuhr oder Hinweis
function trashUpcoming({ sector = TRASH_SECTOR, days = 60, withNotes = false } = {}) {
  const out = [];
  const start = startOfDay();
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const iso = toIsoDate(date);
    if (iso > TRASH_DATA_UNTIL) break;
    const types = trashTypesOn(iso, sector);
    const note = withNotes ? trashNoteOn(iso) : '';
    if (types.length || note) out.push({ iso, date, types, note });
  }
  return out;
}

// Nächster Termin pro Abfallart
function trashNextByType(sector = TRASH_SECTOR) {
  const next = {};
  for (const day of trashUpcoming({ sector, days: 400 })) {
    day.types.forEach(t => { if (!next[t]) next[t] = day.date; });
    if (TRASH_ORDER.every(t => next[t])) break;
  }
  return next;
}

function trashTypeNames(types) {
  return types.map(t => TRASH_TYPES[t].short).join(', ');
}

function trashDataEnded() {
  return toIsoDate(startOfDay()) > TRASH_DATA_UNTIL;
}

registerWidget({
  id: 'trash', pos: 10, title: 'Abfall', icon: 'trash-2', color: 'var(--c-trash)', open: openTrash,
  renderContent: () => {
    if (trashDataEnded()) return miniPlaceholder('calendar-x', 'Neuer Kalender fehlt');
    const days = trashUpcoming({ days: 21 }).slice(0, 3);
    if (!days.length) return miniPlaceholder('calendar-days', 'Keine Abfuhr');
    return days.map(d => {
      const soon = daysUntil(d.date) <= 1;
      return `<div class="mini-list-item trash-mini ${soon ? 'is-soon' : ''}">
        <span class="trash-mini-icons">${d.types.map(t => `<span class="trash-c-${t}">${icon(TRASH_TYPES[t].icon, 'xs')}</span>`).join('')}</span>
        <span class="mini-text"><strong>${escapeHtml(dueLabel(d.date))}</strong> ${escapeHtml(trashTypeNames(d.types))}</span>
      </div>`;
    }).join('');
  },
  getPreview: () => {
    if (trashDataEnded()) return 'Neuer Kalender fehlt';
    const next = trashUpcoming({ days: 21 })[0];
    return next ? `${dueLabel(next.date)}: ${trashTypeNames(next.types)}` : 'Keine Abfuhr';
  }
});

function openTrash() {
  trashViewSector = TRASH_SECTOR;
  trashViewDays = TRASH_PAGE_DAYS;
  openOverlay({
    key: 'trash', title: 'Abfallkalender', color: 'var(--c-trash)',
    render: () => `
      <div class="list-toolbar">
        <div class="segmented segmented-sm" id="trash-sector" data-value="${trashViewSector}">
          ${[1, 2, 3, 4].map(s => `<button type="button" data-value="${s}" class="${s === trashViewSector ? 'active' : ''}">Sektor ${s}${s === TRASH_SECTOR ? ' (wir)' : ''}</button>`).join('')}
        </div>
      </div>
      <div id="trash-content"></div>`,
    init: () => {
      const seg = $('#trash-sector');
      initSegmented(seg.parentElement);
      seg.addEventListener('click', e => {
        const b = e.target.closest('button[data-value]');
        if (!b) return;
        trashViewSector = Number(b.dataset.value);
        renderTrash();
      });
      renderTrash();
    }
  });
}

function trashTileHtml(type, date) {
  const t = TRASH_TYPES[type];
  const days = daysUntil(date);
  const sub = days <= 1 ? date.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' })
    : `in ${days} Tagen`;
  return `
    <div class="card trash-tile trash-c-${type} ${days <= 1 ? 'is-soon' : ''}">
      <div class="card-kicker">${icon(t.icon, 'xs')}<span>${escapeHtml(t.short)}</span></div>
      <div class="trash-tile-value">${escapeHtml(dueLabel(date))}</div>
      <div class="trash-tile-sub">${escapeHtml(sub)}</div>
    </div>`;
}

function trashDayHtml(day) {
  const d = daysUntil(day.date);
  const chips = day.types.map(t => `<span class="chip trash-chip trash-c-${t}">${icon(TRASH_TYPES[t].icon, 'xs')}${escapeHtml(TRASH_TYPES[t].label)}</span>`);
  if (day.note) chips.push(`<span class="chip trash-chip-note">${icon('calendar-x', 'xs')}${escapeHtml(day.note)}</span>`);
  return `
    <div class="list-item trash-day ${d <= 1 ? 'is-soon' : ''}">
      <div class="trash-date">
        <span>${day.date.toLocaleDateString('de-CH', { weekday: 'short' })}</span>
        <strong>${day.date.getDate()}</strong>
      </div>
      <div class="item-content">
        <div class="item-sub">${escapeHtml(d === 0 ? 'Heute' : d === 1 ? 'Morgen' : day.date.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
        <div class="chips">${chips.join('')}</div>
      </div>
    </div>`;
}

function renderTrash() {
  const box = $('#trash-content');
  if (!box) return;
  if (trashDataEnded()) {
    box.innerHTML = emptyStateHtml('calendar-x', 'Neuer Kalender fehlt', `Die Daten reichen bis ${parseIsoDate(TRASH_DATA_UNTIL).toLocaleDateString('de-CH')}. Den neuen Jahresplan gibt es auf allschwil.ch.`);
    refreshIcons();
    return;
  }
  const sector = trashViewSector;
  const next = trashNextByType(sector);
  const tiles = TRASH_ORDER.filter(t => next[t]).map(t => trashTileHtml(t, next[t])).join('');

  const days = trashUpcoming({ sector, days: trashViewDays, withNotes: true });
  let month = '';
  const rows = days.map(day => {
    const m = day.date.toLocaleDateString('de-CH', { month: 'long', year: 'numeric' });
    const head = m !== month ? `<div class="group-title">${escapeHtml(m)}</div>` : '';
    month = m;
    return head + trashDayHtml(day);
  }).join('');
  const more = toIsoDate(addDays(startOfDay(), trashViewDays)) <= TRASH_DATA_UNTIL;

  box.innerHTML = `
    <div class="group-title">Nächste Abfuhr${sector !== TRASH_SECTOR ? ` · Sektor ${sector}` : ''}</div>
    <div class="trash-tiles">${tiles}</div>
    <div class="list trash-list">${rows}</div>
    ${more ? `<div class="trash-more"><button class="pill-btn" id="trash-more-btn">${icon('chevrons-down', 'xs')}<span>Mehr anzeigen</span></button></div>` : ''}
    <p class="trash-source">Quelle: Abfallkalender der Gemeinde Allschwil 2026 und 2027.
      Schredderdienst jeweils montags (1. Montag Sektor 1, 2. Montag Sektor 2 usw.), bei Feiertag am Dienstag, nicht im Januar und Juli.</p>`;
  $('#trash-more-btn')?.addEventListener('click', () => {
    const y = $('#overlay-content').scrollTop;
    trashViewDays += TRASH_PAGE_DAYS;
    renderTrash();
    $('#overlay-content').scrollTop = y;
  });
  refreshIcons();
}
