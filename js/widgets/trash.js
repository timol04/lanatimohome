/* ── Abfall ────────────────────────────────────────────────────
   Daten: js/trash-calendar.js (Allschwil, alle 4 Sektoren)
   Unser Sektor: TRASH_SECTOR in js/config.js (nur dieser wird angezeigt)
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
const TRASH_PAGE_DAYS = 56; // Detailansicht zeigt 8 Wochen, «Weitere Wochen» je 8 mehr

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
  trashViewDays = TRASH_PAGE_DAYS;
  openOverlay({
    key: 'trash', title: 'Abfallkalender', color: 'var(--c-trash)',
    render: () => '<div id="trash-content"></div>',
    init: renderTrash
  });
}

function trashChipsHtml(types) {
  return types.map(t => `<span class="chip trash-chip trash-c-${t}">${icon(TRASH_TYPES[t].icon, 'xs')}${escapeHtml(TRASH_TYPES[t].short)}</span>`).join('');
}

function trashInDays(date) {
  const d = daysUntil(date);
  return d === 0 ? 'heute' : d === 1 ? 'morgen' : `in ${d} Tagen`;
}

// Montag der Woche
function trashWeekStart(date) {
  return addDays(startOfDay(date), -((date.getDay() + 6) % 7));
}
function trashWeekTitle(monday) {
  const diff = Math.round(daysUntil(monday) / 7);
  const sunday = addDays(monday, 6);
  const range = `${monday.getDate()}.${monday.getMonth() !== sunday.getMonth() ? ` ${monday.toLocaleDateString('de-CH', { month: 'short' })}` : ''} – ${sunday.toLocaleDateString('de-CH', { day: 'numeric', month: 'short' })}`;
  if (diff === 0) return { name: 'Diese Woche', range };
  if (diff === 1) return { name: 'Nächste Woche', range };
  return { name: `In ${diff} Wochen`, range };
}

function renderTrash() {
  const box = $('#trash-content');
  if (!box) return;
  if (trashDataEnded()) {
    box.innerHTML = emptyStateHtml('calendar-x', 'Neuer Kalender fehlt', `Die Daten reichen bis ${parseIsoDate(TRASH_DATA_UNTIL).toLocaleDateString('de-CH')}. Den neuen Jahresplan gibt es auf allschwil.ch.`);
    refreshIcons();
    return;
  }

  // 1. Nächster Abfuhrtag gross
  const first = trashUpcoming({ days: 60 })[0];
  const heroHtml = first ? `
    <div class="card trash-hero ${daysUntil(first.date) <= 1 ? 'is-soon' : ''}">
      <div class="card-kicker">Nächste Abfuhr · ${escapeHtml(trashInDays(first.date))}</div>
      <div class="trash-hero-date">${escapeHtml(first.date.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
      <div class="chips">${trashChipsHtml(first.types)}</div>
    </div>` : '';

  // 2. Pro Abfallart der nächste Termin, nach Datum sortiert
  const next = trashNextByType();
  const overview = TRASH_ORDER
    .filter(t => next[t] && (!'SH'.includes(t) || daysUntil(next[t]) <= 60))
    .sort((a, b) => next[a] - next[b])
    .map(t => `
      <div class="trash-row trash-c-${t}">
        <span class="trash-row-icon">${icon(TRASH_TYPES[t].icon, 'sm')}</span>
        <span class="trash-row-name">${escapeHtml(TRASH_TYPES[t].short)}</span>
        <span class="trash-row-date">${escapeHtml(next[t].toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'numeric' }))}</span>
        <span class="trash-row-in">${escapeHtml(trashInDays(next[t]))}</span>
      </div>`).join('');

  // 3. Kalender nach Wochen
  const days = trashUpcoming({ days: trashViewDays, withNotes: true })
    .filter(d => d.types.length || /keine/i.test(d.note));
  const weeks = [];
  days.forEach(day => {
    const key = toIsoDate(trashWeekStart(day.date));
    if (!weeks.length || weeks[weeks.length - 1].key !== key) weeks.push({ key, monday: trashWeekStart(day.date), days: [] });
    weeks[weeks.length - 1].days.push(day);
  });
  const weeksHtml = weeks.map(w => {
    const { name, range } = trashWeekTitle(w.monday);
    return `
      <div class="group-title group-title-split"><span>${escapeHtml(name)}</span><span>${escapeHtml(range)}</span></div>
      <div class="card trash-week">${w.days.map(day => {
        const soon = daysUntil(day.date) <= 1;
        return `
        <div class="trash-week-day ${soon ? 'is-soon' : ''}">
          <span class="trash-week-date"><strong>${escapeHtml(day.date.toLocaleDateString('de-CH', { weekday: 'short' }).replace('.', ''))}</strong> ${day.date.getDate()}.${day.date.getMonth() + 1}.</span>
          <span class="chips">${trashChipsHtml(day.types)}${day.note ? `<span class="chip trash-chip-note">${icon('calendar-x', 'xs')}${escapeHtml(day.note)}</span>` : ''}</span>
        </div>`;
      }).join('')}</div>`;
  }).join('');
  const more = toIsoDate(addDays(startOfDay(), trashViewDays)) <= TRASH_DATA_UNTIL;

  box.innerHTML = `
    ${heroHtml}
    <div class="group-title">Nächster Termin pro Abfallart</div>
    <div class="card trash-overview">${overview}</div>
    ${weeksHtml}
    ${more ? `<div class="trash-more"><button class="pill-btn" id="trash-more-btn">${icon('chevrons-down', 'xs')}<span>Weitere Wochen</span></button></div>` : ''}
    <p class="trash-source">Sektor ${TRASH_SECTOR} · Abfallkalender der Gemeinde Allschwil 2026 und 2027.</p>`;
  $('#trash-more-btn')?.addEventListener('click', () => {
    const y = $('#overlay-content').scrollTop;
    trashViewDays += TRASH_PAGE_DAYS;
    renderTrash();
    $('#overlay-content').scrollTop = y;
  });
  refreshIcons();
}
