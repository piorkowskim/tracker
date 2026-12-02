'use strict';

const KEY = 'maliduzi.sessions.v1';
const RATE_KEY = 'maliduzi.rate';
const HOUR = 3600000;
const DAY = 24 * HOUR;
const $ = (id) => document.getElementById(id);

const monthFmt = new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
const longWeekdayFmt = new Intl.DateTimeFormat('pl-PL', { weekday: 'long' });

let sessions = load();
let view = startOfMonth(new Date());
let openDay = null;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(sessions));
}

function pad(n) { return String(n).padStart(2, '0'); }
function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

function dayKey(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function at(key, hm) {
  const [h, mi] = hm.split(':').map(Number);
  const d = keyToDate(key);
  d.setHours(h, mi, 0, 0);
  return d.getTime();
}

function hhmm(t) {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function dur(s, now = Date.now()) { return (s.end ?? now) - s.start; }

function fmtDur(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

function fmtClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

function running() { return sessions.find((s) => s.end == null); }

function sessionsOn(key) {
  return sessions.filter((s) => dayKey(s.start) === key).sort((a, b) => a.start - b.start);
}

function totalOn(key, now) {
  return sessionsOn(key).reduce((sum, s) => sum + dur(s, now), 0);
}

function monthKeys() {
  const y = view.getFullYear(), m = view.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  return Array.from({ length: days }, (_, i) => `${y}-${pad(m + 1)}-${pad(i + 1)}`);
}

function toggle() {
  const r = running();
  if (r) r.end = Date.now();
  else sessions.push({ id: uid(), start: Date.now(), end: null });
  save();
  render();
}

function renderTimer() {
  const now = Date.now();
  const r = running();
  document.body.classList.toggle('working', !!r);
  $('status').textContent = r ? 'W pracy' : 'Poza pracą';
  $('clock').textContent = fmtClock(r ? dur(r, now) : 0);
  $('since').textContent = r
    ? `od ${hhmm(r.start)}` + (dayKey(r.start) !== dayKey(now) ? ` (${dayFmt.format(r.start)})` : '')
    : '';
  $('toggle').textContent = r ? 'Stop' : 'Start';
  $('todayTotal').textContent = fmtDur(totalOn(dayKey(now), now));

  const tooLong = r && dur(r, now) > 12 * HOUR;
  $('warn').hidden = !tooLong;
  if (tooLong) {
    $('warn').innerHTML = `Licznik chodzi już ${fmtDur(dur(r, now))}. Zapomniałaś wyłączyć? ` +
      `<button class="link" data-day="${dayKey(r.start)}">Popraw</button>`;
  }
}

function renderCalendar() {
  const now = Date.now();
  const todayKey = dayKey(now);
  const keys = monthKeys();
  const grid = $('grid');
  grid.innerHTML = '';
  $('monthLabel').textContent = monthFmt.format(view);

  const offset = (view.getDay() + 6) % 7;
  for (let i = 0; i < offset; i++) grid.append(document.createElement('span'));

  let total = 0, worked = 0;
  keys.forEach((key, i) => {
    const ms = totalOn(key, now);
    const h = ms / HOUR;
    total += ms;
    if (ms > 0) worked++;

    const b = document.createElement('button');
    b.className = 'day' + (key === todayKey ? ' today' : '');
    b.dataset.day = key;
    b.dataset.level = ms === 0 ? 0 : h < 4 ? 1 : h < 8 ? 2 : 3;
    b.innerHTML = `<span class="num">${i + 1}</span>` +
      (ms ? `<span class="hrs">${String(Math.round(h * 10) / 10).replace('.', ',')}h</span>` : '');
    grid.append(b);
  });

  $('monthTotal').textContent = fmtDur(total);
  $('monthDays').textContent = worked;
}

function render() {
  renderTimer();
  renderCalendar();
  if (openDay && $('dayDialog').open) renderDay();
}

function openDayDialog(key) {
  openDay = key;
  renderDay();
  $('dayDialog').showModal();
}

function renderDay() {
  const now = Date.now();
  $('dayTitle').textContent = dayFmt.format(keyToDate(openDay));
  const list = $('sessionList');
  list.innerHTML = '';
  const items = sessionsOn(openDay);
  if (!items.length) list.innerHTML = '<li class="empty">Brak wpisów</li>';

  for (const s of items) {
    const li = document.createElement('li');
    li.dataset.id = s.id;
    li.innerHTML =
      `<input type="time" data-f="start" value="${hhmm(s.start)}">` +
      `<span>–</span>` +
      (s.end == null
        ? '<span class="live">trwa</span>'
        : `<input type="time" data-f="end" value="${hhmm(s.end)}">`) +
      `<button type="button" class="icon-btn del" aria-label="Usuń">✕</button>` +
      `<span class="d">${fmtDur(dur(s, now))}</span>`;
    list.append(li);
  }
  $('dayTotal').textContent = fmtDur(totalOn(openDay, now));
}

function onSessionEdit(e) {
  const li = e.target.closest('li');
  const s = sessions.find((x) => x.id === li?.dataset.id);
  const startV = li?.querySelector('[data-f=start]').value;
  if (!s || !startV) return;

  s.start = at(openDay, startV);
  const endEl = li.querySelector('[data-f=end]');
  if (endEl && endEl.value) {
    let end = at(openDay, endEl.value);
    if (end <= s.start) end += DAY;
    s.end = end;
  }
  save();
  render();
}

function onSessionClick(e) {
  if (!e.target.classList.contains('del')) return;
  const id = e.target.closest('li').dataset.id;
  if (!confirm('Usunąć ten wpis?')) return;
  sessions = sessions.filter((s) => s.id !== id);
  save();
  render();
}

function addSession() {
  sessions.push({ id: uid(), start: at(openDay, '08:00'), end: at(openDay, '16:00') });
  save();
  render();
}

function fmtHM(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  return `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
}

function fmtMoney(v) {
  return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' zł';
}

function fmtDate(d) { return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`; }

function getRate() { return parseFloat(localStorage.getItem(RATE_KEY)) || 0; }

function rangeKeys(from, to) {
  const keys = [];
  for (const d = keyToDate(from); dayKey(d) <= to; d.setDate(d.getDate() + 1)) keys.push(dayKey(d));
  return keys;
}

function periodLabel(from, to) {
  const a = keyToDate(from), b = keyToDate(to);
  const fullMonth = a.getDate() === 1 && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() &&
    b.getDate() === new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
  return fullMonth ? monthFmt.format(a) : `${fmtDate(a)} – ${fmtDate(b)}`;
}

function summaryHtml(from, to, forPrint) {
  const now = Date.now();
  const rate = getRate();
  let rows = '', total = 0, worked = 0;

  for (const key of rangeKeys(from, to)) {
    const items = sessionsOn(key);
    if (!items.length) continue;
    worked++;
    const dayTotal = items.reduce((sum, s) => sum + dur(s, now), 0);
    total += dayTotal;
    const date = keyToDate(key);
    const span = `rowspan="${items.length}"`;

    items.forEach((s, i) => {
      rows += '<tr>' +
        (i === 0
          ? `<td ${span}>${pad(date.getDate())}/${pad(date.getMonth() + 1)}</td><td ${span}>${longWeekdayFmt.format(date)}</td>`
          : '') +
        `<td>${hhmm(s.start)}</td><td>${s.end == null ? '—' : hhmm(s.end)}</td>` +
        (i === 0 ? `<td ${span} class="sum">${fmtHM(dayTotal)}</td>` : '') +
        '</tr>';
    });
  }

  const stat = (label, value, cls = '') => `<div class="${cls}"><dt>${label}</dt><dd>${value}</dd></div>`;
  return '<dl class="stats">' +
    stat('Okres', periodLabel(from, to), 'period') +
    stat('Dni pracy', worked) +
    stat('Godziny', fmtHM(total)) +
    (forPrint && rate ? stat('Stawka', `${String(rate).replace('.', ',')} zł/h`) : '') +
    (rate ? stat('Wypłata', fmtMoney(total / HOUR * rate), 'pay') : '') +
    '</dl>' +
    '<table class="sheet"><thead><tr><th>Data</th><th>Dzień</th><th>Od</th><th>Do</th><th>Suma</th></tr></thead>' +
    `<tbody>${rows || '<tr><td colspan="5">Brak wpisów</td></tr>'}</tbody></table>`;
}

function openSummary() {
  const keys = monthKeys();
  $('rangeFrom').value = keys[0];
  $('rangeTo').value = keys[keys.length - 1];
  $('rate').value = getRate() || '';
  renderSummary();
  $('summaryDialog').showModal();
}

function renderSummary() {
  const from = $('rangeFrom').value, to = $('rangeTo').value;
  $('summaryBody').innerHTML = from && to && from <= to
    ? summaryHtml(from, to, false)
    : '<p class="empty">Wybierz poprawny zakres dat.</p>';
}

function printSummary() {
  const from = $('rangeFrom').value, to = $('rangeTo').value;
  if (!from || !to || from > to) return;
  $('report').innerHTML = '<h1>Ewidencja czasu pracy</h1>' + summaryHtml(from, to, true);
  const prevTitle = document.title;
  document.title = `Godziny ${from} – ${to}`;
  window.print();
  setTimeout(() => { document.title = prevTitle; }, 1000);
}

async function exportBackup() {
  const name = `godziny-kopia-${dayKey(Date.now())}.json`;
  const file = new File([JSON.stringify(sessions)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importBackup(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data) || data.some((s) => typeof s.start !== 'number')) throw new Error();
    if (!confirm(`Zastąpić obecne dane kopią (${data.length} wpisów)?`)) return;
    sessions = data.map((s) => ({ id: s.id || uid(), start: s.start, end: s.end ?? null }));
    save();
    render();
  } catch {
    alert('Nieprawidłowy plik kopii.');
  }
}

$('toggle').addEventListener('click', toggle);
$('prev').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderCalendar(); });
$('next').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderCalendar(); });
$('grid').addEventListener('click', (e) => { const d = e.target.closest('.day'); if (d) openDayDialog(d.dataset.day); });
$('warn').addEventListener('click', (e) => { if (e.target.dataset.day) openDayDialog(e.target.dataset.day); });
$('sessionList').addEventListener('change', onSessionEdit);
$('sessionList').addEventListener('click', onSessionClick);
$('addSession').addEventListener('click', addSession);
$('summaryBtn').addEventListener('click', openSummary);
$('rangeFrom').addEventListener('change', renderSummary);
$('rangeTo').addEventListener('change', renderSummary);
$('rate').addEventListener('input', (e) => { localStorage.setItem(RATE_KEY, e.target.value.replace(',', '.')); renderSummary(); });
$('printBtn').addEventListener('click', printSummary);
$('backupExport').addEventListener('click', exportBackup);
$('backupImport').addEventListener('change', importBackup);
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

let ticks = 0;
setInterval(() => {
  if (!running()) return;
  renderTimer();
  if (++ticks % 30 === 0) renderCalendar();
}, 1000);

render();

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
