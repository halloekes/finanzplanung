// extras.js – Überblick-Tab und Zusatzfunktionen für die Cashflow-App.
// Hängt sich an render() und saveState() der Hauptseite; eigene Daten liegen in state.kpiHistory,
// state.changeLog, state.vermoegen und state.vermoegenHistory.
(function () {
  'use strict';
  if (typeof state === 'undefined' || typeof render !== 'function') return;

  const $ = id => document.getElementById(id);
  const esc = s => escapeHtml(String(s == null ? '' : s));
  const eur0 = n => Math.round(n).toLocaleString('de-DE') + ' €';
  const pct = v => (v * 100).toFixed(1).replace('.', ',') + ' %';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const ym = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);
  const mmY = m => m.slice(5) + '/' + m.slice(0, 4);
  const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  const MONATE_LANG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const jahrBetrag = it => (Number(it.betrag) || 0) * (Number(it.proJahr) || 0);
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

  // ───────── Styles ─────────
  const css = `
#x-upcoming { margin-top: 1.5rem; }
/* Am Handy steht „Was steht an“ nicht über allen Tabs, sondern oben im Überblick. */
@media (max-width: 720px) { #x-upcoming { display: none; } }
@media (min-width: 721px) { .x-mobonly { display: none; } .x-vmob { display: none; } }
@media (max-width: 720px) { .x-vdesk { display: none; } }
.x-vnav { display: flex; gap: 0.5rem; align-items: center; padding: 0.3rem 0; }
.x-vnav .x-btn { width: 2.75rem; height: 2.75rem; padding: 0; font-size: 1.3rem; line-height: 1; } .x-vnav .x-btn:disabled { opacity: 0.3; }
.x-vnav select { flex: 1; height: 2.75rem; font: inherit; font-size: 1rem; font-weight: 600; text-align: center; text-align-last: center; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--bg); color: var(--ink); }
.x-vlist { list-style: none; margin: 0.6rem 0 0; padding: 0; }
.x-vlist li { display: flex; justify-content: space-between; gap: 0.8rem; padding: 0.55rem 0; border-top: 1px solid var(--line); font-size: 0.88rem; }
.x-vlist .n { min-width: 0; } .x-vlist .w { flex: none; text-align: right; font-family: 'JetBrains Mono', monospace; } .x-vlist .w.x-carry { color: var(--ink-soft); }
.x-vlist li.g { font-weight: 700; background: var(--bg-subtle); margin-top: 0.5rem; padding-left: 0.6rem; padding-right: 0.6rem; border-radius: 6px; border-top: 0; } .x-vlist li.s { font-weight: 700; font-size: 1.02rem; border-top: 0; }
.x-card { background: var(--bg-elevated); border: 1px solid var(--line); border-radius: var(--radius-lg); padding: 1.1rem 1.25rem; margin-bottom: 1.1rem; }
.x-h { font-family: 'Fraunces', Georgia, serif; font-size: 1.15rem; font-weight: 600; margin: 0 0 0.2rem; }
.x-sub { font-size: 0.78rem; color: var(--ink-soft); margin: 0 0 0.8rem; }
.x-eyebrow { font-size: 0.7rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-muted); }
.x-list { list-style: none; margin: 0.5rem 0 0; padding: 0; }
.x-list li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.2rem 0.8rem; padding: 0.5rem 0; border-top: 1px solid var(--line); font-size: 0.86rem; cursor: pointer; }
.x-list li:first-child { border-top: 0; }
.x-txt { flex: 1 1 14rem; min-width: 0; }
.x-haken { flex: none; align-self: flex-start; position: relative; width: 1.25rem; height: 1.25rem; padding: 0; border: 1.5px solid var(--line-strong); border-radius: 6px; background: var(--bg-elevated); cursor: pointer; }
.x-haken::before { content: ''; position: absolute; inset: -0.6rem; }
.x-haken::after { content: '✓'; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 700; color: var(--accent); opacity: 0; }
.x-haken:hover { border-color: var(--accent); } .x-haken:hover::after { opacity: 0.35; }
.x-haken.an { background: var(--accent); border-color: var(--accent); } .x-haken.an::after { opacity: 1; color: #fff; }
.x-list li.x-fertig .x-txt { text-decoration: line-through; color: var(--ink-muted); }
.x-date { font-family: 'JetBrains Mono', monospace; font-size: 0.75rem; color: var(--ink-muted); min-width: 5.2rem; }
.x-date.late { color: var(--warning); font-weight: 700; }
.x-chip { font-size: 0.65rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-muted); border: 1px solid var(--line-strong); border-radius: 999px; padding: 0.02rem 0.45rem; white-space: nowrap; }
.x-muted { color: var(--ink-muted); }
.x-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 1rem; }
.x-kpi .v { font-family: 'JetBrains Mono', monospace; font-size: 1.45rem; font-weight: 600; margin-top: 0.25rem; }
.x-kpi .d { font-size: 0.76rem; color: var(--ink-muted); margin-top: 0.2rem; }
.x-up { color: var(--accent); } .x-down { color: var(--warning); }
.x-cal { display: grid; grid-template-columns: repeat(12, 1fr); gap: 0.35rem; align-items: end; height: 150px; margin-top: 0.6rem; }
.x-cal .col { display: flex; flex-direction: column; justify-content: flex-end; height: 100%; cursor: pointer; }
.x-cal .bar { border-radius: 4px 4px 0 0; background: var(--line-strong); min-height: 2px; }
.x-cal .bar.extra { background: var(--gold); border-radius: 4px 4px 0 0; }
.x-cal .bar.base { border-radius: 0; }
.x-cal .col.sel .bar.base { background: var(--ink-muted); }
.x-cal-lbl { display: grid; grid-template-columns: repeat(12, 1fr); gap: 0.35rem; margin-top: 0.3rem; font-size: 0.66rem; text-align: center; color: var(--ink-muted); }
.x-cal-lbl b { display: block; font-family: 'JetBrains Mono', monospace; font-weight: 600; color: var(--ink); font-size: 0.62rem; }
.x-scroll { overflow-x: auto; }
.x-table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
.x-table th { text-align: left; font-size: 0.66rem; letter-spacing: 0.07em; text-transform: uppercase; color: var(--ink-muted); padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--line-strong); white-space: nowrap; }
.x-table td { padding: 0.45rem 0.5rem; border-bottom: 1px solid var(--line); vertical-align: top; }
.x-table td.num, .x-table th.num { text-align: right; font-family: 'JetBrains Mono', monospace; white-space: nowrap; }
.x-yes { color: var(--accent); font-weight: 700; } .x-no { color: var(--warning); font-weight: 700; } .x-na { color: var(--ink-soft); }
.x-cell-sub { display: block; font-size: 0.68rem; color: var(--ink-muted); font-weight: 400; max-width: 11rem; }
.x-btn { border: 1px solid var(--line-strong); background: var(--bg-elevated); border-radius: 999px; padding: 0.35rem 0.9rem; font: inherit; font-size: 0.8rem; cursor: pointer; color: var(--ink); }
.x-btn.dark { background: var(--ink); color: #fff; border-color: var(--ink); }
.x-form { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.8rem; }
.x-form input, .x-form select { font: inherit; font-size: 0.82rem; padding: 0.4rem 0.55rem; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--bg); min-width: 0; }
.x-form input[name="name"] { flex: 2 1 10rem; } .x-form input[name="notiz"] { flex: 1 1 100%; order: 9; } .x-form input[name="zweck"] { flex: 1 1 9rem; } .x-form input[name="wert"] { flex: 1 1 6rem; }
.x-table .note-i, .x-vlist .note-i { display: inline-flex; align-items: center; justify-content: center; width: 1.15rem; height: 1.15rem; margin-left: 0.3rem; vertical-align: middle; border: 1px solid var(--line-strong); border-radius: 50%; font-family: Georgia, serif; font-style: italic; font-size: 0.72rem; line-height: 1; color: var(--ink-muted); background: var(--bg-elevated); cursor: pointer; user-select: none; }
.x-table .note-i:hover, .x-table .note-i.open, .x-vlist .note-i:hover, .x-vlist .note-i.open { color: var(--ink); border-color: var(--ink-muted); }
.x-del { border: 0; background: none; cursor: pointer; color: var(--ink-soft); font-size: 0.9rem; }
.x-grows { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 0.6rem 1rem; margin: 0.8rem 0; }
.x-grow { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.84rem; }
.x-grow .p { font-size: 0.72rem; color: var(--ink-muted); }
.x-grow input, .x-gmon input { font: inherit; font-size: 0.9rem; padding: 0.45rem 0.6rem; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--bg); min-width: 0; font-family: 'JetBrains Mono', monospace; }
.x-gmon { display: inline-flex; align-items: center; gap: 0.6rem; font-size: 0.84rem; font-weight: 600; }
.x-table tr.x-click { cursor: pointer; } .x-table tr.x-click:hover td { background: var(--bg-subtle); }
.x-table tr.x-sel td { background: var(--accent-soft); }
.x-table td.x-carry { color: var(--ink-soft); }
.x-pct { display: block; font-size: 0.66rem; color: var(--ink-muted); white-space: nowrap; }
.x-vl th:first-child, .x-vl td:first-child { position: sticky; left: 0; background: var(--bg-elevated); white-space: nowrap; z-index: 1; }
.x-vl tr.x-qrow td { font-weight: 600; background: var(--bg-subtle); }
.x-vl tr.x-sel td:first-child { background: var(--accent-soft); }
.x-vl tr.x-sub1 td:first-child { padding-left: 1.4rem; } .x-vl tr.x-sub2 td:first-child { padding-left: 2.3rem; }
.x-vl .x-chev { display: inline-block; width: 1.1em; }
.x-table tr.x-grp td { font-weight: 700; background: var(--bg-subtle); border-top: 1px solid var(--line-strong); }
.x-chip.kind { color: var(--gold); border-color: var(--gold); }
.x-table tr.x-grp2 td { font-weight: 600; color: var(--gold); border-top: 1px solid var(--line-strong); }
@media (min-width: 721px) { .tab-bar { gap: 0; } .tab-btn { padding-left: 0.36rem; padding-right: 0.36rem; font-size: 0.72rem; } }
.x-help p, .x-help li { font-size: 0.9rem; line-height: 1.55; } .x-help ol, .x-help ul { margin: 0.4rem 0 0.4rem 1.2rem; padding: 0; } .x-help li { margin-bottom: 0.35rem; } .x-help .x-btn { margin-left: 0.3rem; }
.x-toggle { display: inline-flex; align-items: center; gap: 0.45rem; font-size: 0.82rem; margin: 0 0 0.9rem; cursor: pointer; }
.x-inh { font: inherit; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--ink-muted); border: 1px solid var(--line-strong); border-radius: 999px; padding: 0.1rem 0.4rem; background: var(--bg-elevated); cursor: pointer; }
.x-inh.kind { color: var(--gold); border-color: var(--gold); }
.x-del:disabled { opacity: 0.25; cursor: default; }
.x-rate { width: 5.5rem; text-align: right; font: inherit; font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; padding: 0.2rem 0.4rem; border: 1px solid var(--line-strong); border-radius: 6px; background: var(--bg); }
body.x-readonly .x-rate { pointer-events: none; border-color: transparent; }
.x-grip { cursor: grab; color: var(--ink-soft); padding: 0 0.35rem 0 0; user-select: none; }
.x-table tr.x-rdrag td { opacity: 0.4; }
.x-table tr.x-drop-t td { box-shadow: inset 0 3px 0 var(--gold); } .x-table tr.x-drop-b td { box-shadow: inset 0 -3px 0 var(--gold); }
.x-grip { touch-action: none; -webkit-user-select: none; -webkit-touch-callout: none; }
@media (hover: none) { .x-grip { padding: 0.5rem 0.6rem 0.5rem 0.1rem; font-size: 1.1rem; } }
.nav-edit-row { touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.nav-edit-row::before { content: '⠿'; color: var(--ink-soft); margin-right: 0.2rem; }
.nav-edit-row.x-rdrag { opacity: 0.4; } .nav-edit-row.x-drop-t { box-shadow: inset 0 3px 0 var(--gold); } .nav-edit-row.x-drop-b { box-shadow: inset 0 -3px 0 var(--gold); }
.tab-btn.x-drag { opacity: 0.4; }
.tab-btn.x-drop-l { box-shadow: inset 3px 0 0 var(--gold); } .tab-btn.x-drop-r { box-shadow: inset -3px 0 0 var(--gold); }
#x-simbar { position: fixed; left: 50%; top: 0.6rem; transform: translateX(-50%); z-index: 70; display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.9rem; max-width: calc(100vw - 1.2rem); background: var(--gold); color: #1a1a1a; border-radius: 14px; padding: 0.55rem 0.9rem; font-size: 0.82rem; box-shadow: 0 8px 28px rgba(0,0,0,0.25); }
#x-simbar[hidden], #x-ropill[hidden] { display: none; }
#x-simbar b { font-family: 'JetBrains Mono', monospace; }
#x-ropill { position: fixed; right: 0.7rem; top: 0.6rem; z-index: 70; background: var(--ink); color: #fff; border: 0; border-radius: 999px; padding: 0.45rem 0.9rem; font: inherit; font-size: 0.76rem; cursor: pointer; box-shadow: 0 6px 20px rgba(0,0,0,0.25); }
body.x-sim .tabs, body.x-sim .breakdown { outline: 2px dashed var(--gold); outline-offset: 6px; border-radius: 12px; }
body.x-readonly .col-actions, body.x-readonly .toolbar .btn, body.x-readonly .open-done, body.x-readonly .x-edit,
body.x-readonly #btn-undo, body.x-readonly #btn-redo, body.x-readonly #btn-import, body.x-readonly #btn-reset, body.x-readonly .fsa-card .btn, body.x-readonly .fsa-card .btn-ghost { display: none !important; }
body.x-readonly .checkbox, body.x-readonly #kredit-root input, body.x-readonly #kredit-root button, body.x-readonly #kredit-root select { pointer-events: none; }
@media (max-width: 720px) { .x-cal { height: 120px; } .x-card { padding: 0.95rem 1rem; } }
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ───────── Tab „Überblick“ einhängen ─────────
  if (typeof NAV_ICONS !== 'undefined') {
    NAV_ICONS.cockpit = '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>';
    NAV_SHORT.cockpit = 'Überblick';
    NAV_ICONS.guthaben = '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17a1 1 0 0 1 1 1v2"/><path d="M4 7.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 7.5z"/><circle cx="16" cy="13.5" r="1.1"/>';
    NAV_SHORT.guthaben = 'Guthaben';
  }
  const bar = document.querySelector('.tab-bar'), tabsSec = document.querySelector('.tabs');
  if (bar && tabsSec && !document.querySelector('.tab-btn[data-tab="cockpit"]')) {
    const b = document.createElement('button');
    b.className = 'tab-btn'; b.dataset.tab = 'cockpit';
    b.innerHTML = (typeof navSvg === 'function' ? navSvg('cockpit') : '') + 'Überblick';
    bar.insertBefore(b, bar.firstChild);
    const c = document.createElement('div');
    c.className = 'tab-content'; c.dataset.content = 'cockpit'; c.id = 'x-cockpit';
    tabsSec.insertBefore(c, tabsSec.querySelector('.tab-content'));
  }
  if (bar && tabsSec && !document.querySelector('.tab-btn[data-tab="guthaben"]')) {
    const b = document.createElement('button');
    b.className = 'tab-btn'; b.dataset.tab = 'guthaben';
    b.innerHTML = (typeof navSvg === 'function' ? navSvg('guthaben') : '') + 'Guthaben';
    const first = bar.querySelector('.tab-btn[data-tab="cockpit"]');
    bar.insertBefore(b, first ? first.nextSibling : bar.firstChild);
    const c = document.createElement('div');
    c.className = 'tab-content'; c.dataset.content = 'guthaben'; c.id = 'x-guthaben';
    tabsSec.insertBefore(c, tabsSec.querySelector('.tab-content'));
  }
  // Tabs, deren Inhalt plus.js füllt. Sie entstehen schon hier, damit die gespeicherte Reihenfolge der Leiste sie kennt.
  [['abgleich', 'Abgleich', '<path d="M4 7h11"/><path d="M4 12h7"/><path d="M4 17h7"/><path d="M14 16l2.5 2.5L21 13"/>'],
   ['ausblick', 'Rente', '<path d="M4 19h16"/><path d="M5 15l4-4 4 3 6-8"/><path d="M15 6h4v4"/>'],
   ['notfall', 'Notfall', '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8"/><path d="M8 12h8"/>']].forEach(x => {
    if (!bar || !tabsSec || document.querySelector('.tab-btn[data-tab="' + x[0] + '"]')) return;
    if (typeof NAV_ICONS !== 'undefined') { NAV_ICONS[x[0]] = x[2]; NAV_SHORT[x[0]] = x[1]; }
    const b = document.createElement('button');
    b.className = 'tab-btn'; b.dataset.tab = x[0];
    b.innerHTML = (typeof navSvg === 'function' ? navSvg(x[0]) : '') + x[1];
    bar.appendChild(b);
    const c = document.createElement('div');
    c.className = 'tab-content'; c.dataset.content = x[0]; c.id = 'x-' + x[0];
    tabsSec.appendChild(c);
  });
  if (bar && tabsSec && !document.querySelector('.tab-btn[data-tab="hilfe"]')) {
    if (typeof NAV_ICONS !== 'undefined') { NAV_ICONS.hilfe = '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.9"/><circle cx="12" cy="16.6" r="0.6"/>'; NAV_SHORT.hilfe = 'Anleitung'; }
    const b = document.createElement('button');
    b.className = 'tab-btn'; b.dataset.tab = 'hilfe';
    b.innerHTML = (typeof navSvg === 'function' ? navSvg('hilfe') : '') + 'Anleitung';
    bar.appendChild(b);
    const c = document.createElement('div');
    c.className = 'tab-content'; c.dataset.content = 'hilfe'; c.id = 'x-hilfe';
    tabsSec.appendChild(c);
  }
  const up = document.createElement('section');
  up.className = 'container'; up.id = 'x-upcoming';
  const anchor = document.querySelector('.breakdown');
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(up, anchor);
  const simbar = document.createElement('div'); simbar.id = 'x-simbar'; simbar.hidden = true; document.body.appendChild(simbar);
  const ropill = document.createElement('button'); ropill.id = 'x-ropill'; ropill.type = 'button'; ropill.hidden = true; ropill.textContent = 'Nur-Lesen-Ansicht · beenden'; document.body.appendChild(ropill);

  // ───────── Formular: Fälligkeitsmonat für nicht-monatliche Zahlungen ─────────
  const origCfg = window.getFieldConfigs;
  window.getFieldConfigs = function () {
    const cfg = origCfg.apply(this, arguments);
    const f = { name: 'faelligMonat', label: 'Erste Fälligkeit im Jahr (nur wenn nicht monatlich)', type: 'select', options: [['', '– nicht angegeben –']].concat(MONATE_LANG.map((m, i) => [i + 1, m])) };
    ['position', 'versicherung'].forEach(k => {
      if (cfg[k] && !cfg[k].fields.some(x => x.name === 'faelligMonat')) {
        const i = cfg[k].fields.findIndex(x => x.name === 'proJahr');
        cfg[k].fields.splice(i >= 0 ? i + 1 : cfg[k].fields.length, 0, f);
      }
    });
    return cfg;
  };

  // ───────── Was-wäre-wenn und Nur-Lesen: Speichern abfangen ─────────
  let simBackup = null, simBase = null, simHist = 0;
  let readOnly = ls.get('cf-readonly') === '1';
  const origSave = window.saveState, origRefresh = window.refreshIfRemoteChanged;
  if (typeof origRefresh === 'function') window.refreshIfRemoteChanged = function () { if (simBackup) return Promise.resolve(); return origRefresh.apply(this, arguments); };

  // ───────── Verlauf der Kennzahlen, Vermögen, Änderungsprotokoll ─────────
  function upsert(arr, monat, obj) {
    const e = arr.find(x => x.monat === monat);
    if (e) Object.assign(e, obj); else { arr.push(Object.assign({ monat }, obj)); arr.sort((a, b) => a.monat < b.monat ? -1 : 1); }
  }
  function kpis() {
    const c = compute();
    const sparen = c.sumByCat.Sparen + c.versSparen;
    const fix = c.sumA - sparen - c.sumByCat.Lebenshaltung - c.sumByCat.Rücklage;
    return { c, sparen, fix, sparquote: c.sumE > 0 ? sparen / c.sumE : 0, fixquote: c.sumE > 0 ? fix / c.sumE : 0 };
  }
  // Guthaben: eigene Konten in state.guthaben.konten, Monatsstände in state.guthaben.staende[Monat][Konto].
  // Die drei festen Konten lesen und schreiben state.kredit.staende und speisen so die Kreditablösung.
  const KR = [['kr_cash', 'Trade Republic Cash', 'Cash', 'cash'], ['kr_tr', 'Trade Republic Portfolio', 'Depot', 'tr'], ['kr_ing', 'ING-Depot Kreditablösung', 'Depot', 'ing']];
  const TYPEN = ['Depot', 'Cash', 'Police', 'Bausparer', 'Immobilie', 'Sonstiges', 'Schuld'];
  // Zuordnung je Konto. Ohne eigene Angabe wird sie aus dem Namen abgeleitet (Pippa, Lina, Maria, Martin), sonst „Eltern“.
  const INHABER = ['Eltern', 'Martin', 'Maria', 'Pippa', 'Lina'];
  const inh = k => INHABER.indexOf(k.inhaber) >= 0 ? k.inhaber : k.kr ? 'Eltern' : /pippa/i.test(k.name) ? 'Pippa' : /\blina\b|selina/i.test(k.name) ? 'Lina' : /\bmaria\b/i.test(k.name) ? 'Maria' : /\bmartin\b/i.test(k.name) ? 'Martin' : 'Eltern';
  const istKind = i => i === 'Pippa' || i === 'Lina';
  function G() {
    if (!state.guthaben || typeof state.guthaben !== 'object') state.guthaben = { konten: [], staende: {} };
    const g = state.guthaben;
    if (!Array.isArray(g.konten)) g.konten = [];
    if (!g.staende || typeof g.staende !== 'object') g.staende = {};
    if (Array.isArray(state.vermoegen) && state.vermoegen.length) {
      state.vermoegen.forEach(v => {
        const id = 'g_' + String(v.id || Date.now().toString(36)).replace(/^vm_/, '');
        if (!g.konten.some(k => k.id === id)) g.konten.push({ id, name: v.name, typ: v.typ });
        const m = String(v.stand || ymd(new Date())).slice(0, 7);
        (g.staende[m] = g.staende[m] || {})[id] = Number(v.wert) || 0;
      });
      state.vermoegen = [];
    }
    return g;
  }
  // Monatliche Sparrate je Konto. Portfolio und Depot der Kreditablösung nutzen deren Einstellungen (trSparplan, ingSparplan).
  const KRRATE = { kr_tr: 'trSparplan', kr_ing: 'ingSparplan' };
  function rateOf(k) {
    if (k.kr) { const p = state.kredit && state.kredit.params, f = KRRATE[k.id]; return p && f && Number(p[f]) > 0 ? Number(p[f]) : 0; }
    return Number(k.sparrate) > 0 ? Number(k.sparrate) : 0;
  }
  // Frühere Sparraten: g.raten[Konto] = [{ bis: 'JJJJ-MM', rate }], geschrieben bei jeder Änderung.
  // So rechnet der Verlauf ältere Monate mit der Rate, die damals galt.
  function rateIn(k, m) { const h = ((G().raten || {})[k.id] || []).slice().sort((a, b) => a.bis < b.bis ? -1 : 1).find(x => x.bis >= m); return h ? Number(h.rate) || 0 : rateOf(k); }
  function rateMerken(k) { const g = G(), cur = ym(new Date()); if (!g.raten || typeof g.raten !== 'object') g.raten = {}; const l = g.raten[k.id] = g.raten[k.id] || []; if (!l.some(x => x.bis === cur)) l.push({ bis: cur, rate: rateOf(k) }); }
  function summeRaten(k, von, bis) { let s = 0; for (let i = mIdx(von) + 1; i <= mIdx(bis); i++) s += rateIn(k, Math.floor(i / 12) + '-' + pad(i % 12 + 1)); return s; }
  // Gewinn seit Start: je Konto ein fester Startwert (eingezahlt bis einschließlich Monat eingezahltBis),
  // danach kommt jeden Monat die Sparrate dazu. Ändert sich die Sparrate, schreibt die App den Startwert
  // auf den laufenden Monat fort. So bleibt die Rendite erhalten, auch wenn die Bank sie nach einem Umbau neu ab null rechnet.
  function einzahlungen(k, m) {
    if (k.kr || k.eingezahlt == null || !k.eingezahltBis) return null;
    const n = mIdx(m) - mIdx(k.eingezahltBis);
    return n < 0 ? null : Number(k.eingezahlt) + n * rateOf(k);
  }
  function seitStart(k) {
    const l = letzter(k); if (!l) return null;
    const e = einzahlungen(k, l.monat); if (e == null) return null;
    return { eingezahlt: e, gewinn: l.wert - e, quote: e > 0 ? (l.wert - e) / e : null, monat: l.monat };
  }
  function startCell(k) {
    const s = seitStart(k); if (!s) return '<span class="x-muted">–</span>';
    return '<span class="' + (s.gewinn >= 0 ? 'x-up' : 'x-down') + '" title="Stand ' + mmY(s.monat) + ' minus ' + fmtEur(s.eingezahlt) + ' eingezahlt">' + (s.gewinn >= 0 ? '+' : '−') + eur0(Math.abs(s.gewinn)) + '</span>' +
      (s.quote == null ? '' : '<span class="x-cell-sub">' + (s.quote >= 0 ? '+' : '') + pct(s.quote) + '</span>');
  }
  // Zweck je Konto (z.B. Altersvorsorge); die drei festen Konten gehören immer zur Kreditablösung.
  const zweckOf = k => k.kr ? 'Kreditablösung' : (typeof k.zweck === 'string' ? k.zweck.trim() : '');
  const zwecke = ks => ks.map(zweckOf).filter((z, i, a) => z && a.indexOf(z) === i);
  function zweckSummen(ks) {
    return zwecke(ks).map(z => { const list = ks.filter(k => zweckOf(k) === z);
      const stand = list.reduce((a, k) => { const l = letzter(k); return a + (l ? (k.typ === 'Schuld' ? -l.wert : l.wert) : 0); }, 0), rate = list.reduce((a, k) => a + rateOf(k), 0);
      if (!stand && !rate) return '';
      return '<p class="x-sub" style="margin:0.25rem 0 0"><b>' + esc(z) + ':</b> ' + fmtEur(stand) + ' in ' + list.length + (list.length === 1 ? ' Konto' : ' Konten') + (rate ? ' · Sparpläne ' + fmtEur(rate) + ' pro Monat' : '') + '</p>'; }).join('');
  }
  function rateSumText() { const ks = konten(), sum = k => ks.filter(k).reduce((a, x) => a + rateOf(x), 0); return 'Sparpläne gesamt: ' + fmtEur(sum(() => true)) + ' pro Monat · Eltern ' + fmtEur(sum(x => !istKind(inh(x)))) + ' · Kinder ' + fmtEur(sum(x => istKind(inh(x)))); }
  function krStaende() { const k = state.kredit; return k && Array.isArray(k.staende) ? k.staende : []; }
  function krName(k) { const n = G().krNamen; return (n && typeof n[k[0]] === 'string' && n[k[0]].trim()) || k[1]; }
  // Schnittstelle für plus.js
  window.CF = { konten, letzter, wertIn, monate, inh, istKind, zweckOf, rateOf, summeRaten, einzahlungen, kpis, G, krStaende, numDe: v => numDe(v), mIdx: m => mIdx(m), esc, eur0, pct, mmY, ym, ymd, pad, ls, MONATE_LANG, readOnly: () => readOnly };
  window.kontoName = key => { const k = KR.find(x => x[3] === key); return k ? krName(k) : ''; };
  function konten() {
    const g = G(), ki = g.krInhaber || {}, ord = Array.isArray(g.reihenfolge) ? g.reihenfolge : [];
    const all = KR.map(k => ({ id: k[0], name: krName(k), typ: k[2], kr: k[3], inhaber: ki[k[0]] })).concat(g.konten);
    const pos = k => { const i = ord.indexOf(k.id); return i < 0 ? 1e6 + all.indexOf(k) : i; };
    return all.slice().sort((x, y) => pos(x) - pos(y));
  }
  function wertIn(k, m) {
    if (k.kr) { const s = krStaende().find(x => x.monat === m); return s && s[k.kr] != null ? Number(s[k.kr]) : null; }
    const r = G().staende[m]; return r && r[k.id] != null ? Number(r[k.id]) : null;
  }
  function monate() {
    const set = {}, st = G().staende;
    krStaende().forEach(x => { set[x.monat] = 1; });
    Object.keys(st).forEach(m => { if (st[m] && Object.keys(st[m]).length) set[m] = 1; });
    return Object.keys(set).sort();
  }
  function letzter(k, bis) {
    const ms = monate();
    for (let i = ms.length - 1; i >= 0; i--) { if (bis && ms[i] > bis) continue; const w = wertIn(k, ms[i]); if (w != null) return { monat: ms[i], wert: w }; }
    return null;
  }
  function guthabenRows(bis) {
    return konten().map(k => { const l = letzter(k, bis); return l ? { id: k.id, name: k.name, typ: k.typ, inhaber: inh(k), wert: l.wert, monat: l.monat, stand: 'Stand ' + mmY(l.monat) } : null; }).filter(Boolean);
  }
  function summeGuthaben(bis, kind) { return guthabenRows(bis).filter(r => kind == null || istKind(r.inhaber) === kind).reduce((s, r) => s + (r.typ === 'Schuld' ? -r.wert : r.wert), 0); }
  function vermoegenRows() {
    const rows = guthabenRows(), k = state.kredit;
    if (k && k.params) {
      if (k.params.kleinSaldo > 0) rows.push({ name: 'Hauskredit klein', typ: 'Schuld', kredit: true, inhaber: 'Eltern', wert: k.params.kleinSaldo, stand: 'laut Kreditablösung' });
      if (k.params.grossSaldo > 0) rows.push({ name: 'Hauskredit groß', typ: 'Schuld', kredit: true, inhaber: 'Eltern', wert: k.params.grossSaldo, stand: 'laut Kreditablösung' });
    }
    return rows;
  }
  const fmtSignedEur = v => (v < 0 ? '−' : '') + fmtEur(Math.abs(v));
  function netto(rows) { return rows.reduce((s, r) => s + (r.typ === 'Schuld' ? -r.wert : r.wert), 0); }

  const snapKeys = { einnahmen: 'Einnahme', positionen: 'Ausgabe', versicherungen: 'Versicherung', abos: 'Abo' };
  function snapshot() {
    const o = {};
    Object.keys(snapKeys).forEach(k => { o[k] = {}; (state[k] || []).forEach(it => { o[k][it.id] = { n: (it.versicherer ? it.versicherer + ' ' : '') + (it.bezeichnung || ''), b: Number(it.betrag) || 0, p: Number(it.proJahr) || 0, a: !!it.aktiv, ab: it.ab || '', bis: it.bis || '' }; }); });
    o.staende = (state.kredit && state.kredit.staende ? state.kredit.staende.length : 0);
    return o;
  }
  let lastRef = state, lastSnap = snapshot();
  function logChanges() {
    const now = snapshot(), out = [];
    Object.keys(snapKeys).forEach(k => {
      const a = lastSnap[k] || {}, b = now[k] || {}, t = snapKeys[k];
      Object.keys(b).forEach(id => {
        const x = a[id], y = b[id];
        if (!x) { out.push(t + ' neu: ' + y.n + ' (' + fmtEur(y.b) + ', ' + freqLabel(y.p) + ')'); return; }
        if (x.b !== y.b) out.push(t + ' · ' + y.n + ': Betrag ' + fmtEur(x.b) + ' → ' + fmtEur(y.b));
        if (x.p !== y.p) out.push(t + ' · ' + y.n + ': ' + freqLabel(x.p) + ' → ' + freqLabel(y.p));
        if (x.a !== y.a) out.push(t + ' · ' + y.n + ': ' + (y.a ? 'wieder aktiv' : 'beendet / inaktiv'));
        if (x.ab !== y.ab) out.push(t + ' · ' + y.n + ': gültig ab ' + (y.ab ? fmtDateDe(y.ab) : 'sofort'));
        if (x.bis !== y.bis) out.push(t + ' · ' + y.n + ': gültig bis ' + (y.bis ? fmtDateDe(y.bis) : 'unbefristet'));
        if (x.n !== y.n) out.push(t + ' umbenannt: ' + x.n + ' → ' + y.n);
      });
      Object.keys(a).forEach(id => { if (!b[id]) out.push(t + ' gelöscht: ' + a[id].n); });
    });
    if (now.staende > lastSnap.staende && state.kredit) out.push('Kreditablösung: Stand ' + mmY(state.kredit.staende[state.kredit.staende.length - 1].monat) + ' eingetragen');
    if (out.length) {
      if (!Array.isArray(state.changeLog)) state.changeLog = [];
      const t = new Date().toISOString();
      out.forEach(text => state.changeLog.push({ t, text }));
      if (state.changeLog.length > 300) state.changeLog = state.changeLog.slice(-300);
    }
    lastSnap = now;
  }
  function track() {
    const m = ym(new Date()), k = kpis();
    if (!Array.isArray(state.kpiHistory)) state.kpiHistory = [];
    upsert(state.kpiHistory, m, { einnahmen: Math.round(k.c.sumE * 100) / 100, sparen: Math.round(k.sparen * 100) / 100, fix: Math.round(k.fix * 100) / 100, saldo: Math.round(k.c.saldo * 100) / 100 });
    if (!Array.isArray(state.vermoegenHistory)) state.vermoegenHistory = [];
    const rows = vermoegenRows();
    if (rows.length) upsert(state.vermoegenHistory, m, { netto: Math.round(netto(rows)) });
  }
  window.saveState = function () {
    if (simBackup || readOnly) return;
    try { logChanges(); track(); } catch (err) { console.warn('extras:', err); }
    return origSave.apply(this, arguments);
  };

  // ───────── 1. Was steht an ─────────
  function upcoming() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const t0 = ymd(today), lim = ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 60));
    const items = [];
    (state.versicherungen || []).forEach(v => { if ((v.offen || '').trim()) items.push({ d: v.offenBis || '', chip: 'Offen', text: v.versicherer + ' · ' + v.bezeichnung + ': ' + v.offen, tab: 'versicherungen', always: true, vid: v.id }); });
    (state.abos || []).forEach(a => {
      if (a.aktiv && typeof aboNaechste === 'function') { const n = aboNaechste(a); const d = n instanceof Date ? ymd(n) : (typeof n === 'string' ? n : ''); if (d && d <= lim) items.push({ d, chip: 'Abo', text: a.bezeichnung + ' verlängert sich (' + fmtEur(Number(a.betrag) || 0) + ')', tab: 'abos' }); }
      if (a.endet && a.endet >= t0 && a.endet <= lim) items.push({ d: a.endet, chip: 'Abo', text: a.bezeichnung + ' läuft aus', tab: 'abos' });
    });
    [['einnahmen', 'Einnahme'], ['positionen', 'Ausgabe'], ['versicherungen', 'Vertrag']].forEach(x => (state[x[0]] || []).forEach(it => {
      if (!it.aktiv) return;
      const n = (it.versicherer ? it.versicherer + ' ' : '') + it.bezeichnung, b = ' (' + fmtEur(Number(it.betrag) || 0) + ', ' + freqLabel(it.proJahr) + ')';
      if (it.ab && it.ab > t0 && it.ab <= lim) items.push({ d: it.ab, chip: 'Beginnt', text: x[1] + ' ' + n + b, tab: x[0] });
      if (it.bis && it.bis >= t0 && it.bis <= lim) items.push({ d: it.bis, chip: 'Endet', text: x[1] + ' ' + n + b, tab: x[0] });
    }));
    const k = state.kredit;
    if (k && k.params && Array.isArray(k.staende)) {
      const tag = Number(k.params.tag) || 20, cur = ym(today);
      if (!k.staende.some(s => s.monat === cur)) items.push({ d: cur + '-' + pad(tag), chip: 'Depot', text: 'Depotstände für ' + mmY(cur) + ' eintragen', tab: 'guthaben' });
      [['kleinEnde', 'kleiner Kredit'], ['grossEnde', 'großer Kredit']].forEach(x => {
        const e = k.params[x[0]]; if (!/^\d{4}-\d{2}$/.test(e || '')) return;
        const dt = new Date(Number(e.slice(0, 4)), Number(e.slice(5)) - 1 - (Number(k.params.vorlauf) || 24), 1), d = ymd(dt);
        if (d >= t0 && d <= lim) items.push({ d, chip: 'Kredit', text: 'Sicherungsfrist ' + x[1] + ' beginnt (Zinsbindung endet ' + mmY(e) + ')', tab: 'kredit' });
      });
    }
    (state.freistellungen || []).forEach(f => { const frei = (Number(f.betrag) || 0) - (Number(f.verbraucht) || 0); if (f.art !== 'NV' && Number(f.betrag) > 0 && frei <= 0) items.push({ d: '', chip: 'FSA', text: 'Freistellungsauftrag ' + (f.bezeichnung || '') + ' ist ausgeschöpft', tab: 'freistellungen', always: true }); });
    (state.freistellungen || []).forEach(f => { if (f.art !== 'NV' || !/^\d{4}-\d{2}-\d{2}$/.test(f.gueltigBis || '')) return; const b = f.gueltigBis; const d = ymd(new Date(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1 - 3, 1)); if (d <= lim) items.push({ d, chip: 'NV', text: 'NV-Bescheinigung ' + (f.inhaber || '') + ' läuft am ' + b.slice(8) + '.' + b.slice(5, 7) + '.' + b.slice(0, 4) + ' ab – beim Finanzamt neu beantragen und an die ' + (f.bezeichnung || 'Bank') + ' schicken', tab: 'freistellungen', link: NV_ANTRAG_URL, linkText: 'Antragsformular' }); });
    const abg = state.abgleich && state.abgleich.letzter;
    if (abg && /^\d{4}-\d{2}-\d{2}$/.test(abg.bis || '')) { const d = ymd(new Date(Number(abg.bis.slice(0, 4)), Number(abg.bis.slice(5, 7)) - 1 + 3, Number(abg.bis.slice(8)))); if (d <= lim) items.push({ d, chip: 'Abgleich', text: 'Kontoumsätze mit der App abgleichen', tab: 'abgleich' }); }
    return items.filter(i => i.always || (i.d && i.d <= lim)).sort((a, b) => (a.d || '9999') < (b.d || '9999') ? -1 : 1).map(i => Object.assign(i, { late: i.d && i.d < t0 }));
  }
  const NV_ANTRAG_URL = 'https://www.formulare-bfinv.de/ffw/form/display.do?%24context=7A5A6A4BB0BE99DC8A68';
  // Abhaken: state.erledigt[Schlüssel] = Datum. Der Schlüssel enthält den Termin, deshalb kommt ein Punkt
  // beim nächsten Mal (nächste Verlängerung, nächster Monatsstand) von selbst wieder.
  // Offene Punkte aus Versicherungen wandern beim Abhaken wie bisher mit Datum in den Kommentar des Vertrags.
  let zeigErledigt = false;
  const doneKey = i => [i.chip, i.d || String(new Date().getFullYear()), i.text.replace(/ \([^()]*€[^()]*\)$/, '')].join('|');
  function setErledigt(key, an) {
    pushHistory();
    if (!state.erledigt || typeof state.erledigt !== 'object') state.erledigt = {};
    const alt = new Date(); alt.setMonth(alt.getMonth() - 15);
    Object.keys(state.erledigt).forEach(k => { if (state.erledigt[k] < ymd(alt)) delete state.erledigt[k]; });
    if (an) state.erledigt[key] = ymd(new Date()); else delete state.erledigt[key];
    saveState(); render();
    showToast(an ? 'Erledigt' : 'Wieder offen');
  }
  function renderUpcoming() {
    const alle = upcoming().map(i => Object.assign(i, { key: doneKey(i) })), erl = state.erledigt || {};
    const fertig = alle.filter(i => !i.vid && erl[i.key]), it = alle.filter(i => i.vid || !erl[i.key]);
    const haken = (i, an) => '<button type="button" class="x-haken x-edit' + (an ? ' an' : '') + '" ' + (i.vid ? 'data-open-done="' + esc(i.vid) + '"' : 'data-x-done="' + esc(i.key) + '" data-an="' + (an ? 0 : 1) + '"') + ' title="' + (an ? 'Wieder öffnen' : 'Als erledigt abhaken') + '" aria-label="' + esc((an ? 'Wieder öffnen: ' : 'Erledigt: ') + i.text) + '"></button>';
    const zeile = (i, an) => '<li data-x-go="' + i.tab + '"' + (an ? ' class="x-fertig"' : '') + '>' + haken(i, an) + '<span class="x-date' + (i.late && !an ? ' late' : '') + '">' + (i.d ? fmtDateDe(i.d) : 'ohne Termin') + '</span><span class="x-chip">' + i.chip + '</span><span class="x-txt">' + esc(i.text) + (i.link ? ' · <a href="' + esc(i.link) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">' + esc(i.linkText || 'Link') + ' ↗</a>' : '') + '</span></li>';
    up.innerHTML = '<div class="x-card" style="margin-bottom:0"><div class="x-eyebrow">Was steht an · nächste 60 Tage</div>' + (it.length ? '<ul class="x-list">' + it.map(i => zeile(i, false)).join('') + '</ul>' : '<div class="x-sub" style="margin:0.5rem 0 0">' + (fertig.length ? 'Alles erledigt.' : 'Nichts fällig.') + '</div>') +
      (fertig.length ? '<button type="button" class="x-btn" style="margin-top:0.7rem" data-x-zeigfertig="1">' + (zeigErledigt ? 'Erledigte ausblenden' : fertig.length + ' erledigt · anzeigen') + '</button>' + (zeigErledigt ? '<ul class="x-list">' + fertig.map(i => zeile(i, true)).join('') + '</ul>' : '') : '') + '</div>';
  }

  // ───────── 2. Jahreskalender ─────────
  let calSel = new Date().getMonth();
  function calendar() {
    const months = Array.from({ length: 12 }, () => ({ extra: 0, items: [] }));
    let base = 0, unknown = 0; const unk = [];
    const add = (it, label, monat) => {
      if (!gilt(it)) return;
      const pj = Number(it.proJahr) || 0, b = Number(it.betrag) || 0;
      if (pj >= 12) { base += b * pj / 12; return; }
      if (!pj) return;
      const m0 = Number(monat);
      if (!(m0 >= 1 && m0 <= 12)) { unknown += b * pj; unk.push(label); return; }
      for (let i = 0; i < pj; i++) { const m = (m0 - 1 + i * (12 / pj)) % 12; months[Math.round(m)].extra += b; months[Math.round(m)].items.push({ label, b }); }
    };
    (state.positionen || []).forEach(p => add(p, p.bezeichnung, p.faelligMonat));
    (state.versicherungen || []).forEach(v => add(v, v.versicherer + ' ' + v.bezeichnung, v.faelligMonat));
    const pk = typeof pauschalKonten === 'function' ? pauschalKonten() : null;
    (state.abos || []).forEach(a => { if (pk && aboInPauschale(a, pk)) return; const m = /^\d{4}-(\d{2})-/.exec(a.naechste || ''); add(a, a.bezeichnung + ' (Abo)', m ? Number(m[1]) : ''); });
    return { months, base, unknown, unk };
  }
  function renderCalendar() {
    const c = calendar(), max = Math.max.apply(null, c.months.map(m => c.base + m.extra)) || 1, sel = c.months[calSel];
    return '<div class="x-card"><h3 class="x-h">Zahlungen übers Jahr</h3><p class="x-sub">Grau: alles Monatliche (' + eur0(c.base) + '). Gold: Quartals-, Halbjahres- und Jahreszahlungen im jeweiligen Monat.</p>' +
      '<div class="x-cal">' + c.months.map((m, i) => '<div class="col' + (i === calSel ? ' sel' : '') + '" data-x-cal="' + i + '" title="' + MONATE_LANG[i] + ': ' + eur0(c.base + m.extra) + '">' +
        (m.extra > 0 ? '<div class="bar extra" style="height:' + (m.extra / max * 100).toFixed(1) + '%"></div>' : '') + '<div class="bar base" style="height:' + (c.base / max * 100).toFixed(1) + '%"></div></div>').join('') + '</div>' +
      '<div class="x-cal-lbl">' + c.months.map((m, i) => '<span>' + MONATE[i] + '<b>' + (m.extra > 0 ? '+' + Math.round(m.extra).toLocaleString('de-DE') : '') + '</b></span>').join('') + '</div>' +
      '<div style="margin-top:0.9rem;font-size:0.84rem"><strong>' + MONATE_LANG[calSel] + ':</strong> ' + eur0(c.base + sel.extra) + (sel.items.length ? ' · davon zusätzlich ' + sel.items.map(x => esc(x.label) + ' ' + fmtEur(x.b)).join(', ') : ' · keine Sonderzahlung') + '</div>' +
      (c.unk.length ? '<p class="x-sub" style="margin:0.7rem 0 0">Ohne Fälligkeitsmonat (' + eur0(c.unknown) + ' pro Jahr, nicht im Diagramm): ' + c.unk.map(esc).join(', ') + '. Den Monat trägst du beim Bearbeiten des Eintrags ein.</p>' : '') + '</div>';
  }

  // ───────── 4. Kennzahlen ─────────
  function renderKpis() {
    const k = kpis(), cur = ym(new Date());
    const hist = (state.kpiHistory || []).filter(h => h.monat < cur), prev = hist[hist.length - 1];
    const d = (now, was, good) => { if (was == null) return ''; const x = (now - was) * 100; if (Math.abs(x) < 0.05) return ' · unverändert zum Vormonat'; return ' · <span class="' + ((x > 0) === good ? 'x-up' : 'x-down') + '">' + (x > 0 ? '+' : '−') + Math.abs(x).toFixed(1).replace('.', ',') + ' Punkte</span> zum Vormonat'; };
    const pq = prev && prev.einnahmen > 0 ? { s: prev.sparen / prev.einnahmen, f: prev.fix / prev.einnahmen } : {};
    const card = (t, v, sub) => '<div class="x-card x-kpi" style="margin:0"><div class="x-eyebrow">' + t + '</div><div class="v">' + v + '</div><div class="d">' + sub + '</div></div>';
    return '<div class="x-grid" style="margin-bottom:1.1rem">' +
      card('Sparquote', pct(k.sparquote), eur0(k.sparen) + ' von ' + eur0(k.c.sumE) + d(k.sparquote, pq.s, true)) +
      card('Fixkostenquote', pct(k.fixquote), eur0(k.fix) + ' fest gebunden' + d(k.fixquote, pq.f, false)) +
      card('Saldo am Monatsende', fmtSigned(k.c.saldo) + ' €', 'Lebenshaltung ' + eur0(k.c.sumByCat.Lebenshaltung) + ' · Rücklagen ' + eur0(k.c.sumByCat.Rücklage)) + '</div>' +
      '<p class="x-sub">Sparquote: Kategorie Sparen und kapitalbildende Versicherungen. Fixkosten: Wohnen, Mobilität, Kinder, Sonstiges, Abos, Schutzversicherungen und Kreditraten. Lebenshaltung und Rücklagen zählen in keine der beiden Quoten.</p>';
  }

  // ───────── 5. Absicherung pro Person ─────────
  const COVER = [['BU', /berufsunf|\bbu\b/i], ['Risikoleben', /risiko-?\s?leben/i], ['Haftpflicht', /haftpflicht/i], ['Unfall', /unfall/i], ['Reisekranken', /reisekranken/i], ['Zahn', /zahn/i], ['Krankentagegeld', /krankentagegeld|\bktg\b/i], ['Altersvorsorge', /rente|rürup|ruerup|\bbav\b|altersvorsorge|lebensversicherung|bauspar/i]];
  const NOPERSON = /^(Auto|Alle|Familie|Haus|Kfz|Und|Wandelbots|Gmbh)$/i;
  function renderCover() {
    const act = (state.versicherungen || []).filter(gilt), set = [];
    act.filter(v => COVER.some(c => c[1].test(v.bezeichnung || ''))).forEach(v => String(v.vp || '').split(/[^A-Za-zÄÖÜäöüß]+/).forEach(n => { if (/^[A-ZÄÖÜ][a-zäöüß]+$/.test(n) && !NOPERSON.test(n) && !set.includes(n)) set.push(n); }));
    if (!set.length) return '';
    const covers = (v, p) => /\balle\b|familie/i.test(v.vp || '') || new RegExp('(^|[^A-Za-zÄÖÜäöüß])' + p + '([^A-Za-zÄÖÜäöüß]|$)').test(v.vp || '');
    const rows = set.map(p => '<tr><td><strong>' + esc(p) + '</strong></td>' + COVER.map(c => {
      const hit = act.filter(v => c[1].test(v.bezeichnung || '') && !(c[0] === 'Altersvorsorge' && /risiko/i.test(v.bezeichnung || '')) && covers(v, p));
      return '<td>' + (hit.length ? '<span class="x-yes">✓' + (hit.length > 1 ? ' ×' + hit.length : '') + '</span><span class="x-cell-sub">' + hit.map(v => esc(v.versicherer)).join(', ') + '</span>' : '<span class="x-no">–</span>') + '</td>';
    }).join('') + '</tr>').join('');
    return '<div class="x-card"><h3 class="x-h">Absicherung pro Person</h3><p class="x-sub">Aus den aktiven Verträgen: versicherte Person und Stichwörter in der Bezeichnung. „×2“ heißt zwei Verträge für dasselbe Risiko. Ein Strich kann auch bedeuten, dass der Vertrag anders heißt oder woanders läuft, etwa über den Arbeitgeber.</p>' +
      '<div class="x-scroll"><table class="x-table"><thead><tr><th>Person</th>' + COVER.map(c => '<th>' + c[0] + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }

  // ───────── 7. Vermögen ─────────
  function renderVermoegen() {
    const mitKredit = ls.get('cf-verm-kredit') !== '0';
    const alle = vermoegenRows(), rows = mitKredit ? alle : alle.filter(r => !r.kredit), n = netto(rows), cur = ym(new Date());
    const hist = (state.vermoegenHistory || []).filter(h => h.monat < cur), prev = hist[hist.length - 1];
    const el = rows.filter(r => !istKind(r.inhaber)), ki = rows.filter(r => istKind(r.inhaber));
    const sum = (list, t) => list.filter(r => r.typ === t).reduce((s, r) => s + r.wert, 0);
    const von = p => ki.filter(r => r.inhaber === p);
    const zeile = r => '<tr><td>' + esc(r.name) + '</td><td class="x-muted">' + esc(r.inhaber) + '</td><td class="x-muted">' + esc(r.typ) + '</td><td class="num">' + (r.typ === 'Schuld' ? '−' : '') + fmtEur(r.wert) + '</td><td class="x-muted">' + esc(r.stand || '') + '</td></tr>';
    const kopf = (titel, list, cls) => '<tr class="' + cls + '"><td colspan="3">' + titel + '</td><td class="num">' + fmtSignedEur(netto(list)) + '</td><td></td></tr>';
    const gruppe = (titel, list) => list.length ? kopf(titel, list, 'x-grp') + list.map(zeile).join('') : '';
    const kinder = ki.length ? kopf('Kinder', ki, 'x-grp') + ['Pippa', 'Lina'].map(p => von(p).length ? kopf(p, von(p), 'x-grp2') + von(p).map(zeile).join('') : '').join('') : '';
    const schuld = sum(el, 'Schuld');
    return '<div class="x-card"><h3 class="x-h">Vermögen</h3><p class="x-sub">Zusammenfassung aus dem Tab Guthaben, jeweils mit dem letzten eingetragenen Stand und getrennt nach Eltern und Kindern. Die Hauskredite kommen aus der Kreditablösung.</p>' +
      '<label class="x-toggle"><input type="checkbox" data-x-vkredit="1"' + (mitKredit ? ' checked' : '') + '> Hauskredite einrechnen</label>' +
      '<div class="x-grid" style="margin-bottom:0.9rem"><div class="x-kpi"><div class="x-eyebrow">' + (mitKredit ? 'Eltern netto' : 'Eltern ohne Hauskredite') + '</div><div class="v">' + eur0(netto(el)) + '</div><div class="d">Guthaben ' + eur0(netto(el) + schuld) + (schuld || mitKredit ? ' · Schulden ' + eur0(schuld) : '') + '</div></div>' +
      '<div class="x-kpi"><div class="x-eyebrow">Kinder</div><div class="v">' + eur0(netto(ki)) + '</div><div class="d">Pippa ' + eur0(netto(von('Pippa'))) + ' · Lina ' + eur0(netto(von('Lina'))) + '</div></div>' +
      '<div class="x-kpi"><div class="x-eyebrow">' + (mitKredit ? 'Familie gesamt' : 'Familie ohne Hauskredite') + '</div><div class="v">' + eur0(n) + '</div><div class="d">' + (!mitKredit ? 'Hauskredite ausgeblendet' : prev ? (n - prev.netto >= 0 ? '+' : '−') + eur0(Math.abs(n - prev.netto)) + ' seit ' + mmY(prev.monat) : 'Verlauf wird ab jetzt monatlich festgehalten') + '</div></div></div>' +
      '<div class="x-scroll"><table class="x-table"><thead><tr><th>Posten</th><th>Zuordnung</th><th>Art</th><th class="num">Wert</th><th>Stand</th></tr></thead><tbody>' +
      gruppe('Eltern', el) + kinder + '</tbody></table></div>' +
      '<div style="margin-top:0.8rem"><button type="button" class="x-btn dark" data-x-go="guthaben">Stände im Tab Guthaben eintragen</button></div></div>';
  }

  // ───────── Tab „Anleitung“ ─────────
  // Bei jeder Funktionsänderung mitpflegen: HILFE_STAND und die Texte unten.
  const HILFE_STAND = '31.12.2026';
  function renderHilfe() {
    const el = $('x-hilfe'); if (!el) return;
    const n = k => esc(window.kontoName(k)), tag = state.kredit && state.kredit.params && state.kredit.params.tag ? state.kredit.params.tag : 20;
    const go = (tab, txt) => '<button type="button" class="x-btn" data-x-go="' + tab + '">' + txt + '</button>';
    const card = (h, body) => '<div class="x-card x-help"><h3 class="x-h">' + h + '</h3>' + body + '</div>';
    el.innerHTML =
      card('So funktioniert die App', '<p>Hier steht, was bei uns wann zu tun ist und wo es eingetragen wird. Die App speichert jede Änderung von selbst in unserer gemeinsamen Datei in Google Drive. Oben rechts steht dann „gerade gesichert“.</p><p class="x-sub" style="margin:0">Stand der Anleitung: ' + HILFE_STAND + ' · App-Version ' + esc(typeof APP_VERSION === 'string' ? APP_VERSION : '') + '</p>') +
      card('Einmal im Monat, ab dem ' + tag + '.', '<ol><li>Tab <b>Guthaben</b> öffnen. ' + go('guthaben', 'Zu Guthaben') + '</li><li>Unter „Monatsstand eintragen“ den aktuellen Wert jedes Kontos eintippen, so wie er in der jeweiligen Bank-App steht. Leere Felder behalten den letzten Wert.</li><li>' + n('cash') + ', ' + n('tr') + ' und ' + n('ing') + ' immer zusammen eintragen. Sie speisen die Kreditablösung.</li><li>„Stand speichern“ drücken. Der Überblick und die Kreditablösung rechnen sofort neu.</li></ol><p>Vertippt? Im Verlauf unten auf den Monat klicken, Wert korrigieren, noch einmal speichern.</p>') +
      card('Wenn sich etwas ändert', '<ul><li><b>Gehalt, Kindergeld, neue Einnahme:</b> Tab Einnahmen, Zeile bearbeiten oder neu anlegen.</li><li><b>Neue oder geänderte Ausgabe, Sparplan, Rücklage:</b> Tab Ausgaben &amp; Sparen.</li><li><b>Etwas ändert sich erst später</b> (neuer Handyvertrag ab Januar, Gehalt ab März): Beim alten Eintrag „Gültig bis“ setzen, den neuen mit „Gültig ab“ anlegen. Die App schaltet am Stichtag selbst um und zeigt den Wechsel vorher unter „Was steht an“.</li><li><b>Versicherung neu, gekündigt oder Beitrag geändert:</b> nur im Tab Versicherungen. Unter Ausgaben &amp; Sparen erscheinen die Versicherungen automatisch ganz unten als zwei Sammelzeilen „Versicherungen (Schutz)“ und „Versicherungen (Kapital)“. Dort nichts zusätzlich als Position anlegen, sonst zählt der Beitrag doppelt.</li><li><b>Abo abgeschlossen oder gekündigt:</b> Tab Abos, mit Verlängerungsdatum.</li><li><b>Sparplan eines Depots geändert:</b> Tab Guthaben, in der Konten-Tabelle die Sparrate in der Zeile ändern. Die Spalte „Gewinn seit Start“ rechnet ab dann mit der neuen Rate weiter.</li><li><b>Depot umgeschichtet</b> (alles verkauft und neu gekauft, die Bank zeigt die Rendite neu ab null): nichts tun. „Gewinn seit Start“ im Tab Guthaben rechnet mit dem eingetragenen Startwert weiter. Nur bei einer einmaligen Ein- oder Auszahlung über den Stift „Eingezahlt bisher“ neu setzen.</li><li><b>Neues Konto oder Depot:</b> Tab Guthaben, unter der Konten-Tabelle anlegen und zuordnen (Eltern, Martin, Maria, Pippa, Lina).</li><li><b>Einmalige größere Ein- oder Auszahlung geplant</b> (Bonus, Steuererstattung): Tab Kreditablösung, „Geplante Ein- und Auszahlungen“. Ist das Geld schon da, reicht der nächste Monatsstand.</li></ul>') +
      card('Wenn Post von einer Versicherung kommt', '<ol><li>Brief scannen und in Google Drive in den Ordner „1_Scans“ legen.</li><li>Martin schreibt Claude „neuer Scan“. Claude benennt das Dokument, sortiert es in den Vertragsordner, trägt Änderungen im Tab Versicherungen ein und bereitet eine Mail an unseren Berater vor.</li><li>Der Name jeder Versicherung im Tab Versicherungen ist ein Link zum Ordner mit allen Unterlagen.</li></ol>') +
      card('Einmal im Quartal: Abgleich mit dem Konto', '<ol><li>Bei der ING am Laptop einloggen, Girokonto öffnen, Umsätze der letzten drei Monate als CSV exportieren. Dasselbe fürs Extrakonto mit den Quartals- und Jahresausgaben, bei Bedarf auch bei bunq.</li><li>Tab <b>Abgleich</b> öffnen und die Dateien auswählen.' + go('abgleich', 'Zum Abgleich') + '</li><li>Die App zeigt, was fehlt, was einen anderen Betrag hat und was sie nicht kennt. Mit einem Klick den neuen Betrag übernehmen oder eine Buchung zuordnen. Zuordnungen merkt sie sich.</li></ol><p>Die Umsätze selbst bleiben im Browser und werden nirgends gespeichert.</p>') +
      card('Im Notfall', '<p>Der Tab <b>Notfall</b> zeigt auf einer Seite, was zuerst zu tun ist, wen man anruft und welche Konten und Verträge es gibt. Er füllt sich aus der App und ist damit immer aktuell. Über „Drucken“ entsteht ein PDF oder Papier.' + go('notfall', 'Zum Notfall-Blatt') + '</p>') +
      card('Einmal im Jahr', '<ul><li><b>Dezember:</b> Freistellungsaufträge fürs nächste Jahr prüfen (Tab Freistellungsaufträge) und bis 15.12. die Verlustbescheinigung bei den Banken im Blick haben.</li><li><b>NV-Bescheinigungen der Kinder</b> (ING, gültig bis Ende 2028): Statt eines Freistellungsauftrags über 1.000 € liegt bei der ING für Pippa und Lina je eine Nichtveranlagungsbescheinigung vom Finanzamt vor. Damit werden ihre Kapitalerträge dort ganz ohne Steuerabzug ausgezahlt. Rund drei Monate vor Ablauf erscheint ein Hinweis unter „Was steht an“: dann beim Finanzamt Dresden-Nord neu beantragen (<a href="' + NV_ANTRAG_URL + '" target="_blank" rel="noopener">Antragsformular</a>) und an die ING schicken. Die PDFs liegen in Drive unter Finanzen/ING.</li><li><b>Januar:</b> Jahresbeiträge und Standmitteilungen der Versicherungen kommen. Wie oben über „neuer Scan“.</li><li>Im Überblick zeigt der Jahreskalender, in welchen Monaten Jahres- und Quartalszahlungen anfallen.</li></ul>') +
      card('Marias Bausparer und der Bonuszins', '<p><b>Kurz gesagt:</b> Liegen lassen und weiter besparen. Auf Post der Debeka zur Zuteilung nichts unterschreiben, ohne vorher hier nachzulesen.</p>' +
        '<ul><li><b>Worum es geht:</b> Wer am Ende auf das Bauspardarlehen verzichtet, bekommt einen höheren Zins, und zwar rückwirkend für die ganze Laufzeit seit 2004. Das Darlehen brauchen wir nicht, den Zins nehmen wir gern.</li>' +
        '<li><b>Warum Warten sich lohnt:</b> Der Zins hängt an der Bewertungszahl. Sie steht im Jahresauszug und wächst, solange der Vertrag läuft.</li></ul>' +
        '<div class="x-scroll" id="x-bonuszins" style="scroll-margin-top:9rem"><table class="x-table"><tbody><tr><td><b>Bewertungszahl</b></td><td><b>Zins rückwirkend</b></td><td><b>erreicht etwa</b></td></tr><tr><td>ab 2.400</td><td>3,5 %</td><td>2026</td></tr><tr><td>ab 4.000</td><td>4,0 %</td><td>2029/30</td></tr><tr><td>ab 6.000</td><td>4,5 %</td><td>2033</td></tr></tbody></table></div>' +
        '<ul><li><b>Zuteilungsschreiben:</b> nicht annehmen und nicht auf das Darlehen verzichten, solange wir das Geld nicht brauchen. Beides kann den Vertrag beenden, und der Zins bleibt auf der bis dahin erreichten Stufe.</li>' +
        '<li><b>Sparrate:</b> Bucht die Debeka nicht mehr ab, selbst einen Dauerauftrag einrichten.</li>' +
        '<li><b>Für den kleinen Hauskredit (07/2032):</b> Dann gilt voraussichtlich die Stufe 4,0 %. Rund ein halbes Jahr vorher, bis 01/2032, bei der Debeka die Auszahlung mit Darlehensverzicht anstoßen. Nicht einfach kündigen, das kann den Bonus kosten.</li>' +
        '<li><b>Oder länger warten:</b> Reicht das Ersparte auch ohne den Bausparer für den kleinen Kredit, kann er bis zum großen Kredit (06/2034) laufen. Dann ist die Stufe 4,5 % drin.</li></ul>' +
        '<p class="x-sub" style="margin:0"><b>Noch nicht bestätigt:</b> Stufen und Jahre sind unser Kenntnisstand und eine Schätzung. Vor jeder Entscheidung schriftlich von der Debeka bestätigen lassen: aktuelle Bewertungszahl, Zins je Stufe und der richtige Weg zur Auszahlung.</p>') +
      card('Was ist wo', '<div class="x-scroll"><table class="x-table"><tbody>' + [
        ['Überblick', 'Kennzahlen, Jahreskalender, Vermögen von Eltern und Kindern, Absicherung pro Person, Änderungsprotokoll. Der Schalter „Hauskredite einrechnen“ blendet die Kredite ein oder aus.'],
        ['Guthaben', 'Monatsstände aller Konten und Depots, Sparraten, Gewinn seit Start, Zuordnung und Reihenfolge der Konten. Dazu je Konto ein Graph mit dem Wert in Euro und einer mit der Rendite in Prozent, also ohne Einzahlungen. Gestrichelt heißt: für diese Zeit fehlen Monatswerte. Girokonto und bunq-Konten stehen nur als Liste darunter, weil sich ihr Stand täglich ändert. Ein kleines i neben dem Namen zeigt eine Notiz.'],
        ['Abgleich', 'Vergleicht den Export der Bank mit der App.'],
        ['Rente', 'Hochrechnung von Vermögen und Renten bis zum Ruhestand, mit drei Renditen. Die Annahmen stehen darunter und lassen sich ändern.'],
        ['Notfall', 'Alles Wichtige auf einer druckbaren Seite.'],
        ['Einnahmen', 'Alles, was monatlich oder jährlich reinkommt.'],
        ['Ausgaben & Sparen', 'Fixkosten, Lebenshaltung, Sparpläne und Rücklagen.'],
        ['Versicherungen', 'Alle Verträge mit Beitrag, offenen Punkten und Link zu den Unterlagen. Beendete Verträge stehen unten eingeklappt.'],
        ['Abos', 'Laufende Abos mit nächster Verlängerung.'],
        ['Konto-Verteilung', 'Welcher Betrag monatlich auf welches Konto gehen muss.'],
        ['Freistellungsaufträge', 'Verteilung des Sparerpauschbetrags auf die Banken, dazu die NV-Bescheinigungen der Kinder mit Gültigkeit. Neue NV-Bescheinigung: „+ Freistellungsauftrag“, Art „NV-Bescheinigung“, Gültig bis eintragen, Betrag leer lassen.'],
        ['Kreditablösung', 'Reicht das Ersparte, um die beiden Hauskredite zum Ende der Zinsbindung abzulösen? Mit Hochrechnung, Szenarien und Rendite der Depots.']
      ].map(r => '<tr><td style="white-space:nowrap"><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table></div>') +
      card('Gut zu wissen', '<ul><li><b>Was steht an:</b> Die Liste zeigt, was in den nächsten 60 Tagen fällig ist. Am Laptop steht sie oben auf der Seite, am Handy im Überblick. Ein Klick auf den Text springt zur richtigen Stelle, das Kästchen davor hakt den Punkt ab. Abgehakte lassen sich darunter wieder einblenden und öffnen. Wiederkehrende Punkte erscheinen zum nächsten Termin von selbst neu. Bei Versicherungen wandert der erledigte Punkt mit Datum in den Kommentar des Vertrags.</li><li><b>Rückgängig:</b> Die Pfeile oben nehmen die letzte Änderung zurück.</li><li><b>Nur ansehen:</b> Im Überblick ganz unten gibt es eine Nur-Lesen-Ansicht, in der nichts verändert werden kann.</li><li><b>Ausprobieren:</b> „Was wäre wenn“ im Überblick rechnet Änderungen durch, ohne sie zu speichern.</li><li><b>Meldung „Konflikt“:</b> Jemand anderes hat gleichzeitig gespeichert. „Neuen Stand laden“ wählen und die eigene Änderung noch einmal machen.</li><li><b>Leiste „Neue Version verfügbar“:</b> antippen, dann lädt die App die aktuelle Fassung.</li><li><b>Handy:</b> Unten stehen vier Bereiche, der Rest unter „Mehr“. Über „Leiste anpassen“ lassen sich die Einträge mit dem Finger an eine andere Stelle ziehen; die Konten im Tab Guthaben über den Griff links in der Zeile. Am Laptop lassen sich die Symbole in der Menüleiste verschieben.</li></ul>');
  }

  // ───────── Tab „Guthaben“ ─────────
  let gMonth = null, gKEdit = null;
  const numDe = v => {
    let t = String(v == null ? '' : v).replace(/[\s€]/g, '');
    if (!t) return null;
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const n = Number(t); return isFinite(n) ? n : NaN;
  };
  const inDe = n => n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
  // Kennzahlen oben im Guthaben-Tab: gesamt, Eltern, je Kind; Hauskredite zuschaltbar (gleiche Einstellung wie im Überblick).
  function gKpis(ks, last, prevM) {
    const mit = ls.get('cf-verm-kredit') !== '0', p = state.kredit && state.kredit.params;
    const schuld = mit && p ? (Number(p.kleinSaldo) || 0) + (Number(p.grossSaldo) || 0) : 0;
    const sumF = (bis, f) => guthabenRows(bis).filter(r => f(r.inhaber)).reduce((a, r) => a + (r.typ === 'Schuld' ? -r.wert : r.wert), 0);
    // Veränderung nur über Konten, die schon im Vergleichsmonat einen Stand hatten; neu erfasste Konten sind kein Zuwachs.
    const alt = {}; if (prevM) guthabenRows(prevM).forEach(r => { alt[r.id] = r.wert; });
    const diff = f => { const rs = last && prevM ? guthabenRows(last).filter(r => f(r.inhaber) && alt[r.id] != null) : []; return rs.length ? rs.reduce((a, r) => a + (r.typ === 'Schuld' ? -1 : 1) * (r.wert - alt[r.id]), 0) : null; };
    const box = (titel, f, abz) => { const v = last ? sumF(last, f) : 0, d = diff(f);
      return '<div class="x-kpi"><div class="x-eyebrow">' + titel + '</div><div class="v">' + eur0(v - abz) + '</div><div class="d">' + (d == null ? (last ? 'Vergleich ab dem nächsten Monatsstand' : '&nbsp;') : '<span class="' + (d >= 0 ? 'x-up' : 'x-down') + '">' + (d >= 0 ? '+' : '−') + eur0(Math.abs(d)) + '</span> seit ' + mmY(prevM)) + (abz ? '<br>nach ' + eur0(abz) + ' Hauskrediten' : '') + '</div></div>'; };
    return '<div class="x-card"><label class="x-toggle"><input type="checkbox" data-x-vkredit="1"' + (mit ? ' checked' : '') + '> Hauskredite einrechnen</label>' +
      '<div class="x-grid">' + box(mit ? 'Gesamt netto' : 'Guthaben gesamt', () => true, schuld) + box('Maria und Martin', i => !istKind(i), schuld) + box('Pippa', i => i === 'Pippa', 0) + box('Lina', i => i === 'Lina', 0) + '</div>' +
      '<p class="x-sub" style="margin:0.8rem 0 0">' + (last ? 'Stand ' + mmY(last) + ' · ' + ks.length + ' Konten. Die Veränderung enthält Einzahlungen. Verglichen werden nur Konten, die schon im früheren Monat einen Stand hatten.' : 'Noch keine Stände eingetragen.') + '</p></div>';
  }
  // Verlauf: laufendes Quartal monatsweise, abgeschlossene Quartale und Jahre als aufklappbare Zeile.
  // Unter jedem Wert die Veränderung zum vorherigen Stand: gesamt und „Markt“ ohne Sparraten und Depotkäufe.
  // Am Handy statt der breiten Tabelle: ein Monat auf einmal, Konten untereinander, blättern mit Pfeilen.
  let gVm = null;
  const notizI = k => k.notiz ? ' <span class="note-i" data-note="' + esc(k.notiz) + '" role="button" aria-label="Notiz anzeigen">i</span>' : '';
  function verlaufMobil(ks, ms) {
    const m = ms.indexOf(gVm) >= 0 ? gVm : ms[ms.length - 1], i = ms.indexOf(m), vor = i > 0 ? ms[i - 1] : null;
    const zeile = k => { const l = letzter(k, m); if (!l) return ''; const carry = l.monat < m, b = carry ? null : bewegung(k, m, vor);
      return '<li><span class="n">' + esc(k.name) + notizI(k) + '</span><span class="w' + (carry ? ' x-carry' : '') + '">' + (k.typ === 'Schuld' ? '−' : '') + fmtEur(l.wert) + '<span class="x-pct">' + (carry ? 'Stand ' + mmY(l.monat) : b ? pz(b.ges) + (b.markt != null ? ' · Markt ' + pz(b.markt) : '') : 'erster Stand') + '</span></span></li>'; };
    const gruppe = (titel, f) => { const list = ks.filter(k => f(inh(k)) && letzter(k, m)); if (!list.length) return ''; const sum = list.reduce((a, k) => a + (k.typ === 'Schuld' ? -1 : 1) * letzter(k, m).wert, 0); return '<li class="g"><span class="n">' + titel + '</span><span class="w">' + fmtEur(sum) + '</span></li>' + list.map(zeile).join(''); };
    return '<div class="x-vmob"><div class="x-vnav"><button type="button" class="x-btn" data-x-vm="' + (vor || '') + '"' + (vor ? '' : ' disabled') + ' aria-label="Monat davor">‹</button><select data-x-vmsel="1" aria-label="Monat">' + ms.slice().reverse().map(x => '<option value="' + x + '"' + (x === m ? ' selected' : '') + '>' + mmY(x) + '</option>').join('') + '</select><button type="button" class="x-btn" data-x-vm="' + (ms[i + 1] || '') + '"' + (ms[i + 1] ? '' : ' disabled') + ' aria-label="Monat danach">›</button></div>' +
      '<ul class="x-vlist"><li class="s"><span class="n">Summe</span><span class="w">' + fmtEur(summeGuthaben(m)) + '</span></li>' + gruppe('Maria und Martin', x => !istKind(x)) + gruppe('Pippa', x => x === 'Pippa') + gruppe('Lina', x => x === 'Lina') + '</ul>' +
      '<button type="button" class="x-btn x-edit" style="margin-top:0.8rem" data-x-gmon="' + m + '">' + mmY(m) + ' bearbeiten</button></div>';
  }
  const gOpen = {};
  const mIdx = m => Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1;
  const pz = v => (v >= 0 ? '+' : '−') + (Math.abs(v) * 100).toFixed(1).replace('.', ',') + ' %';
  function bewegung(k, bis, vor) {
    const w = letzter(k, bis), p = vor ? letzter(k, vor) : null;
    if (!w || !p || w.monat <= vor || !(p.wert > 0)) return null;
    let zu = summeRaten(k, p.monat, w.monat);
    if (k.kr === 'tr' || k.kr === 'ing') krStaende().forEach(x => { if (x.monat > p.monat && x.monat <= w.monat) zu += Number(k.kr === 'tr' ? x.kaufTr : x.kaufIng) || 0; });
    return { ges: w.wert / p.wert - 1, markt: /^(Cash|Schuld|Immobilie|Sonstiges)$/.test(k.typ) ? null : (w.wert - p.wert - zu) / p.wert };
  }
  function verlaufHtml(ks, ms, sel) {
    const kopf = '<div class="x-card"><h3 class="x-h">Verlauf</h3><p class="x-sub x-vmob">Klein darunter: Veränderung zum vorherigen Stand. „Markt“ ist dieselbe Zahl ohne Einzahlungen.</p><p class="x-sub x-vdesk">Ein Klick auf einen Monat lädt ihn oben zum Bearbeiten; abgeschlossene Quartale und Jahre lassen sich aufklappen. Unter jedem Wert steht die Veränderung zum vorherigen Stand, dahinter „Markt“: dieselbe Veränderung ohne Sparrate und Depotkäufe. Gerechnet wird mit der Sparrate, die im jeweiligen Monat hinterlegt war; bei Cash-Konten gibt es keine Markt-Zahl. Graue Werte sind fortgeschrieben.</p>';
    if (!ms.length) return kopf + '<p class="x-muted">Noch keine Stände.</p></div>';
    const vorOf = m => { const i = ms.indexOf(m); return i > 0 ? ms[i - 1] : null; };
    const cell = (k, bis, vor, start) => { const l = letzter(k, bis); if (!l) return '<td class="num x-carry">–</td>';
      const carry = l.monat < start, b = carry ? null : bewegung(k, bis, vor);
      return '<td class="num' + (carry ? ' x-carry' : '') + '">' + (k.typ === 'Schuld' ? '−' : '') + fmtEur(l.wert) + (b ? '<span class="x-pct">' + pz(b.ges) + (b.markt != null ? ' · Markt ' + pz(b.markt) : '') + '</span>' : '') + '</td>'; };
    const sumCell = (kind, bis, vor, fett) => { const v = summeGuthaben(bis, kind), pv = vor ? summeGuthaben(vor, kind) : null;
      const neu = ks.some(k => (kind == null || istKind(inh(k)) === kind) && letzter(k, bis) && !(vor && letzter(k, vor)));
      return '<td class="num">' + (fett ? '<b>' : '') + fmtEur(v) + (fett ? '</b>' : '') + (pv > 0 && !neu ? '<span class="x-pct">' + pz(v / pv - 1) + '</span>' : '') + '</td>'; };
    const row = (label, bis, vor, start, attrs, cls) => '<tr class="' + cls + '" ' + attrs + '><td>' + label + '</td>' + ks.map(k => cell(k, bis, vor, start)).join('') + sumCell(false, bis, vor) + sumCell(true, bis, vor) + sumCell(null, bis, vor, true) + '</tr>';
    const mon = (mo, lvl) => row(mmY(mo), mo, vorOf(mo), mo, 'data-x-gmon="' + mo + '"', 'x-click' + (mo === sel ? ' x-sel' : '') + (lvl ? ' x-sub' + lvl : ''));
    const grp = (id, label, list, lvl) => row('<span class="x-chev">' + (gOpen[id] ? '▾' : '▸') + '</span>' + label, list[list.length - 1], vorOf(list[0]), list[0], 'data-x-gq="' + id + '"', 'x-click x-qrow' + (lvl ? ' x-sub' + lvl : ''));
    const years = {};
    ms.forEach(m => { const y = m.slice(0, 4), q = Math.floor((Number(m.slice(5)) - 1) / 3); ((years[y] = years[y] || {})[q] = years[y][q] || []).push(m); });
    const last = ms[ms.length - 1], cy = last.slice(0, 4), cq = Math.floor((Number(last.slice(5)) - 1) / 3);
    let body = '';
    Object.keys(years).sort().reverse().forEach(y => {
      const qs = Object.keys(years[y]).map(Number).sort((a, b) => b - a);
      const quarter = (q, lvl) => { const list = years[y][q], id = y + 'Q' + (q + 1); return grp(id, 'Q' + (q + 1) + ' ' + y, list, lvl) + (gOpen[id] ? list.slice().reverse().map(mo => mon(mo, lvl + 1)).join('') : ''); };
      if (y === cy) qs.forEach(q => { body += q === cq ? years[y][q].slice().reverse().map(mo => mon(mo, 0)).join('') : quarter(q, 0); });
      else { const all = qs.slice().reverse().reduce((a, q) => a.concat(years[y][q]), []); body += grp(y, 'Jahr ' + y, all, 0) + (gOpen[y] ? qs.map(q => quarter(q, 1)).join('') : ''); }
    });
    return kopf + verlaufMobil(ks, ms) + '<div class="x-scroll x-vdesk"><table class="x-table x-vl"><thead><tr><th>Monat</th>' + ks.map(k => '<th class="num">' + esc(k.name) + notizI(k) + '</th>').join('') + '<th class="num">Eltern</th><th class="num">Kinder</th><th class="num">Summe</th></tr></thead><tbody>' + body + '</tbody></table></div></div>';
  }
  function renderGuthaben() {
    const el = $('x-guthaben'); if (!el) return;
    const ae = document.activeElement;
    if (ae && el.contains(ae) && /^(INPUT|SELECT)$/.test(ae.tagName)) return;
    const ks = konten(), ms = monate(), m = gMonth || ym(new Date()), kn = key => ks.find(k => k.kr === key).name;
    const last = ms[ms.length - 1], prevM = ms.length > 1 ? ms[ms.length - 2] : null;
    const kst = krStaende().find(x => x.monat === m), base = !krStaende().length || m === krStaende()[0].monat;
    const row = k => { const w = wertIn(k, m), l = letzter(k, m < (last || m) ? m : null), vor = letzter(k);
      const ref = w == null ? (vor ? 'zuletzt ' + fmtEur(vor.wert) + ' (' + mmY(vor.monat) + ')' : 'noch kein Stand') : 'für ' + mmY(m) + ' eingetragen';
      return '<label class="x-grow"><span>' + esc(k.name) + ' <span class="x-chip' + (istKind(inh(k)) ? ' kind' : '') + '">' + esc(inh(k)) + '</span> <span class="x-chip">' + esc(k.typ) + '</span>' + (k.kr ? ' <span class="x-chip">Kreditablösung</span>' : '') + '</span><input type="text" inputmode="decimal" name="w_' + esc(k.id) + '" value="' + inDe(w) + '" placeholder="' + (vor ? inDe(vor.wert) : '0') + '"><span class="p">' + ref + '</span></label>'; };
    const ked = gKEdit ? ks.find(k => k.id === gKEdit) : null;
    if (!ked) gKEdit = null;
    el.innerHTML =
      gKpis(ks, last, prevM) +
      '<div class="x-card"><h3 class="x-h">Monatsstand eintragen</h3><p class="x-sub">Einmal im Monat die aktuellen Stände eintragen. Leere Felder bleiben beim letzten bekannten Wert. Die drei Konten mit dem Vermerk „Kreditablösung“ landen automatisch dort und müssen zusammen eingetragen werden. Für einen älteren Monat den Monat umstellen oder unten im Verlauf anklicken.</p>' +
      '<form id="x-gform" class="x-edit"><label class="x-gmon">Monat <input type="month" name="monat" value="' + esc(m) + '"></label>' +
      '<div class="x-grows">' + ks.map(row).join('') + '</div>' +
      (base ? '' : '<div class="x-grows"><label class="x-grow"><span>Depotkauf ' + esc(kn('tr')) + ' aus ' + esc(kn('cash')) + ', einmalig</span><input type="text" inputmode="decimal" name="kaufTr" value="' + inDe(kst && kst.kaufTr ? kst.kaufTr : null) + '" placeholder="0"><span class="p">nur für die Renditerechnung in der Kreditablösung</span></label>' +
        '<label class="x-grow"><span>Depotkauf ' + esc(kn('ing')) + ' aus ' + esc(kn('cash')) + ', einmalig</span><input type="text" inputmode="decimal" name="kaufIng" value="' + inDe(kst && kst.kaufIng ? kst.kaufIng : null) + '" placeholder="0"><span class="p">Sparraten zählen nicht dazu</span></label></div>') +
      '<button class="x-btn dark" type="submit">Stand ' + mmY(m) + ' speichern</button></form></div>' +
      '<div class="x-card"><h3 class="x-h">Konten</h3><p class="x-sub">Hier legst du fest, welche Guthaben du führst und wem sie zugeordnet sind. Pippa und Lina zählen im Überblick als Kinder, alles andere als Eltern. Die Zuordnung änderst du direkt in der Zeile, die Reihenfolge durch Ziehen der Zeile oder mit den Pfeilen; sie gilt genauso für „Monatsstand eintragen“, den Verlauf und den Überblick. Die Sparrate tippst du direkt in die Zeile; bei den Konten der Kreditablösung ist es derselbe Wert wie dort in den Einstellungen. Über den Stift änderst du Name, Art, Zweck, Notiz und „Eingezahlt bisher“. „Gewinn seit Start“ ist der letzte Stand minus alles, was eingezahlt wurde: einmal den bisher eingezahlten Betrag mit Monat eintragen (z.B. den Einstandswert aus der Bank-App), danach zählt die App jeden Monat die Sparrate dazu. So bleibt die Rendite auch dann sichtbar, wenn die Bank sie nach einem Umbau des Depots neu ab null rechnet. Konten mit demselben Zweck, zum Beispiel Altersvorsorge, werden unter der Tabelle zusammengezählt. Ein geänderter Name gilt sofort überall in der App, auch in der Kreditablösung.</p>' +
      '<div class="x-scroll"><table class="x-table"><thead><tr><th></th><th>Konto</th><th>Zuordnung</th><th>Art</th><th class="num">Sparplan / Monat</th><th class="num">Letzter Stand</th><th></th><th class="num" title="Letzter Stand minus alles, was eingezahlt wurde">Gewinn seit Start</th><th></th><th>Zweck</th></tr></thead><tbody>' +
      ks.map((k, i) => { const l = letzter(k); return '<tr draggable="true" data-x-krow="' + esc(k.id) + '"><td style="white-space:nowrap"><span class="x-grip x-edit" title="Ziehen, um die Reihenfolge zu ändern">⠿</span></td><td>' + esc(k.name) + notizI(k) + '</td><td><select class="x-inh x-edit' + (istKind(inh(k)) ? ' kind' : '') + '" data-x-kinh="' + esc(k.id) + '" title="Zuordnung ändern">' + INHABER.map(t => '<option' + (inh(k) === t ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></td><td class="x-muted">' + esc(k.typ) + '</td><td class="num">' + (k.kr && !KRRATE[k.id] ? '<span class="x-muted" title="Die Einzahlung pro Quartal steht in den Einstellungen der Kreditablösung">–</span>' : '<input class="x-rate" type="text" inputmode="decimal" data-x-krate="' + esc(k.id) + '" value="' + (rateOf(k) ? inDe(rateOf(k)) : '') + '" placeholder="–" title="Monatliche Sparrate in €"' + (k.kr && !(state.kredit && state.kredit.params) ? ' disabled' : '') + '>') + '</td><td class="num">' + (l ? fmtEur(l.wert) : '–') + '</td><td class="x-muted">' + (l ? mmY(l.monat) : '') + '</td><td class="num">' + startCell(k) + '</td><td>' +
        (k.kr ? '<button type="button" class="x-del x-edit" data-x-kedit="' + esc(k.id) + '" title="Umbenennen">✎</button>' : '<button type="button" class="x-del x-edit" data-x-kedit="' + esc(k.id) + '" title="Name, Zuordnung und Art ändern">✎</button><button type="button" class="x-del x-edit" data-x-kdel="' + esc(k.id) + '" title="Konto mit allen Ständen löschen">✕</button>') + '</td><td class="x-muted" style="white-space:nowrap">' + esc(zweckOf(k)) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="x-sub" id="x-ratesum" style="margin:0.6rem 0 0">' + rateSumText() + '</p>' + zweckSummen(ks) + (Array.isArray(G().ohneStand) && G().ohneStand.length ? '<p class="x-sub" style="margin:0.8rem 0 0"><b>Konten ohne Stand:</b> ' + G().ohneStand.map(k => esc(k.name) + (k.zweck ? ' (' + esc(k.zweck) + ')' : '')).join(', ') + '. Ihr Guthaben ändert sich täglich, deshalb wird es hier nicht erfasst und zählt nicht ins Vermögen.</p>' : '') + '<form class="x-form x-edit" id="x-kform"><input name="name" placeholder="Neues Konto, z.B. Scalable grow grow grow" required value="' + (ked ? esc(ked.name) : '') + '"><select name="inhaber" title="Zuordnung">' + INHABER.map(t => '<option' + (ked && inh(ked) === t ? ' selected' : '') + '>' + t + '</option>').join('') + '</select><select name="typ" title="Art"' + (ked && ked.kr ? ' disabled' : '') + '>' + TYPEN.map(t => '<option' + (ked && ked.typ === t ? ' selected' : '') + '>' + t + '</option>').join('') + '</select><button class="x-btn dark" type="submit">' + (ked ? 'Speichern' : 'Konto anlegen') + '</button><input name="zweck" list="x-zwecke" placeholder="Zweck, z.B. Altersvorsorge" value="' + (ked ? esc(zweckOf(ked)) : '') + '"' + (ked && ked.kr ? ' disabled' : '') + '><datalist id="x-zwecke">' + zwecke(ks).map(z => '<option value="' + esc(z) + '">').join('') + '</datalist><input name="notiz" placeholder="Notiz, z.B. Vertragsnummer, Zins, Fristen" value="' + (ked && ked.notiz ? esc(ked.notiz) : '') + '"' + (ked && ked.kr ? ' disabled' : '') + '>' +
        '<input name="eingezahlt" inputmode="decimal" placeholder="Eingezahlt bisher, €" title="Alles, was bis einschließlich des Monats rechts eingezahlt wurde, z.B. der Einstandswert aus der Bank-App. Leer lassen, wenn unbekannt." value="' + (ked && ked.eingezahlt != null ? inDe(ked.eingezahlt) : '') + '"' + (ked && ked.kr ? ' disabled' : '') + '>' +
        '<label class="x-gmon">bis einschl. <input type="month" name="eingezahltBis" value="' + esc((ked && ked.eingezahltBis) || ym(new Date())) + '"' + (ked && ked.kr ? ' disabled' : '') + '></label>' +
        (ked ? '<button class="x-btn" type="button" data-x-kcancel="1">Abbrechen</button>' : '') + '</form></div>' +
      '<div id="x-graphen"></div>' + verlaufHtml(ks, ms, m);
    if (window.PLUS) window.PLUS.graphen();
  }
  function saveGuthaben(form) {
    const el = form.elements, m = el.namedItem('monat').value, ks = konten(), vals = {};
    if (!/^\d{4}-\d{2}$/.test(m)) { showToast('Bitte einen Monat wählen'); return; }
    for (const k of ks) { const v = numDe(el.namedItem('w_' + k.id).value); if (v !== null && !(v >= 0)) { showToast('„' + k.name + '“: bitte einen Betrag ab 0 eintragen'); return; } vals[k.id] = v; }
    const kr = KR.map(k => vals[k[0]]), filled = kr.filter(v => v !== null).length, S0 = krStaende();
    if (filled > 0 && filled < 3) { showToast(KR.map(k => krName(k)).join(', ') + ' bitte zusammen eintragen'); return; }
    if (filled === 3 && S0.length && m < S0[0].monat) { showToast('Der Monat liegt vor dem ersten Stand der Kreditablösung'); return; }
    const kT = el.namedItem('kaufTr') ? numDe(el.namedItem('kaufTr').value) : null, kI = el.namedItem('kaufIng') ? numDe(el.namedItem('kaufIng').value) : null;
    if ((kT !== null && !(kT >= 0)) || (kI !== null && !(kI >= 0))) { showToast('Depotkäufe bitte als positive Beträge eintragen'); return; }
    pushHistory();
    if (filled === 3) {
      if (!state.kredit) state.kredit = { params: null, staende: [] };
      const S = state.kredit.staende || (state.kredit.staende = []), base = !S.length || m === S[0].monat;
      const rec = { monat: m, cash: kr[0], tr: kr[1], ing: kr[2] };
      if (!base && kT > 0) rec.kaufTr = kT;
      if (!base && kI > 0) rec.kaufIng = kI;
      const at = S.findIndex(x => x.monat === m);
      if (at >= 0) S[at] = rec; else S.push(rec);
      S.sort((a, b) => a.monat < b.monat ? -1 : a.monat > b.monat ? 1 : 0);
    }
    const g = G(), r = g.staende[m] || {};
    g.konten.forEach(k => { if (vals[k.id] === null) delete r[k.id]; else r[k.id] = vals[k.id]; });
    if (Object.keys(r).length) g.staende[m] = r; else delete g.staende[m];
    gMonth = m;
    if (document.activeElement) document.activeElement.blur();
    saveState(); render();
    if (typeof window.renderKredit === 'function') window.renderKredit();
    showToast('Stand ' + mmY(m) + ' gespeichert');
  }

  // ───────── 6. Änderungsprotokoll ─────────
  function renderLog() {
    const log = (state.changeLog || []).slice(-40).reverse();
    return '<div class="x-card"><h3 class="x-h">Letzte Änderungen</h3>' + (log.length ?
      '<ul class="x-list" style="cursor:default">' + log.map(l => '<li style="cursor:default"><span class="x-date">' + new Date(l.t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) + '</span><span>' + esc(l.text) + '</span></li>').join('') + '</ul>' :
      '<p class="x-sub" style="margin:0">Noch nichts protokolliert. Ab jetzt hält die App jede Änderung an Einnahmen, Ausgaben, Versicherungen und Abos fest.</p>') + '</div>';
  }

  // ───────── 3. und 8. Schalter ─────────
  function renderModes() {
    return '<div class="x-card"><h3 class="x-h">Ansichten</h3><p class="x-sub">Was-wäre-wenn: Verträge und Posten probeweise ab- oder anschalten und Beträge ändern, ohne dass etwas gespeichert wird. Nur-Lesen: blendet alle Bearbeiten-Knöpfe aus, gedacht zum Zeigen oder für ein zweites Gerät.</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:0.6rem"><button type="button" class="x-btn dark" data-x-sim="1">Was-wäre-wenn starten</button><button type="button" class="x-btn" data-x-ro="1">Nur-Lesen-Ansicht einschalten</button></div></div>';
  }
  function renderSimbar() {
    document.body.classList.toggle('x-sim', !!simBackup);
    document.body.classList.toggle('x-readonly', readOnly);
    ropill.hidden = !readOnly;
    simbar.hidden = !simBackup;
    if (!simBackup) return;
    const k = kpis(), dS = k.c.saldo - simBase.saldo;
    simbar.innerHTML = '<strong>Was-wäre-wenn</strong><span>Saldo <b>' + fmtSigned(simBase.saldo) + ' €</b> → <b>' + fmtSigned(k.c.saldo) + ' €</b> (' + (dS >= 0 ? '+' : '−') + fmtEur(Math.abs(dS)) + ')</span><span>Sparquote <b>' + pct(simBase.sparquote) + '</b> → <b>' + pct(k.sparquote) + '</b></span><button type="button" class="x-btn" data-x-sim="0">Beenden, nichts speichern</button>';
  }
  function setSim(on) {
    if (on && !simBackup) {
      if (readOnly) return;
      const k = kpis(); simBase = { saldo: k.c.saldo, sparquote: k.sparquote };
      simBackup = JSON.stringify(state); simHist = historyStack.length;
      showToast('Was-wäre-wenn: Änderungen werden nicht gespeichert');
    } else if (!on && simBackup) {
      state = JSON.parse(simBackup); simBackup = null; simBase = null;
      lastRef = state; lastSnap = snapshot();
      historyStack.length = Math.min(historyStack.length, simHist); redoStack = [];
      if (typeof updateUndoUi === 'function') updateUndoUi();
      if (typeof lastRemoteCheck !== 'undefined') { try { lastRemoteCheck = 0; } catch (e) {} }
      if (typeof origRefresh === 'function') origRefresh();
      showToast('Was-wäre-wenn beendet');
    }
    render();
  }

  // ───────── Rendern ─────────
  function renderCockpit() {
    const el = $('x-cockpit'); if (!el) return;
    el.innerHTML = '<div class="x-mobonly">' + up.innerHTML.replace('style="margin-bottom:0"', '') + '</div>' + renderKpis() + renderCalendar() + renderVermoegen() + renderCover() + renderLog() + renderModes();
  }
  function renderExtras() {
    if (state !== lastRef && !simBackup) { lastRef = state; lastSnap = snapshot(); }
    try { renderUpcoming(); renderCockpit(); renderGuthaben(); renderHilfe(); renderSimbar(); } catch (err) { console.warn('extras render:', err); }
  }
  const origRender = window.render;
  window.render = function () { const r = origRender.apply(this, arguments); renderExtras(); return r; };

  // ───────── Bedienung ─────────
  document.body.addEventListener('click', (e) => {
    const t = e.target;
    const hk = t.closest && t.closest('.x-haken');
    if (hk) { if (hk.dataset.xDone) setErledigt(hk.dataset.xDone, hk.dataset.an === '1'); return; }
    if (t.dataset && t.dataset.xZeigfertig) { zeigErledigt = !zeigErledigt; renderUpcoming(); renderCockpit(); return; }
    const go = t.closest && t.closest('[data-x-go]');
    if (go && typeof goTab === 'function') {
      const zid = go.dataset.xZiel;
      goTab(go.dataset.xGo, zid ? false : undefined);
      if (zid) setTimeout(() => { const z = $(zid); if (z) z.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
      return; }
    const cal = t.closest && t.closest('[data-x-cal]');
    if (cal) { calSel = Number(cal.dataset.xCal); renderCockpit(); return; }
    if (t.dataset && t.dataset.xSim) { setSim(t.dataset.xSim === '1'); return; }
    if (t.dataset && t.dataset.xRo) { if (simBackup) setSim(false); readOnly = true; ls.set('cf-readonly', '1'); render(); return; }
    if (t === ropill) { readOnly = false; ls.set('cf-readonly', '0'); render(); return; }
    const gq = t.closest && t.closest('[data-x-gq]');
    if (gq) { gOpen[gq.dataset.xGq] = !gOpen[gq.dataset.xGq]; if (document.activeElement) document.activeElement.blur(); renderGuthaben(); return; }
    if (t.dataset && t.dataset.xVm) { gVm = t.dataset.xVm; renderGuthaben(); return; }
    const gm = t.closest && t.closest('[data-x-gmon]');
    if (gm) { gMonth = gm.dataset.xGmon; if (document.activeElement) document.activeElement.blur(); renderGuthaben(); const f = $('x-gform'); if (f && f.scrollIntoView) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (t.dataset && t.dataset.xKmove) {
      const ids = konten().map(k => k.id), i = ids.indexOf(t.dataset.xKmove), j = i + Number(t.dataset.dir);
      if (i < 0 || j < 0 || j >= ids.length) return;
      pushHistory();
      const tmp = ids[i]; ids[i] = ids[j]; ids[j] = tmp;
      G().reihenfolge = ids;
      if (document.activeElement) document.activeElement.blur();
      saveState(); render();
      return;
    }
    if (t.dataset && t.dataset.xKedit) { gKEdit = t.dataset.xKedit; if (document.activeElement) document.activeElement.blur(); renderGuthaben(); const n = document.querySelector('#x-kform [name="name"]'); if (n) { n.focus(); n.select(); } return; }
    if (t.dataset && t.dataset.xKcancel) { gKEdit = null; if (document.activeElement) document.activeElement.blur(); renderGuthaben(); return; }
    if (t.dataset && t.dataset.xKdel) {
      const id = t.dataset.xKdel, g = G();
      if (gKEdit === id) gKEdit = null;
      if (document.activeElement) document.activeElement.blur();
      pushHistory();
      g.konten = g.konten.filter(k => k.id !== id);
      Object.keys(g.staende).forEach(m => { delete g.staende[m][id]; if (!Object.keys(g.staende[m]).length) delete g.staende[m]; });
      saveState(); render();
      showToast('Konto gelöscht – lässt sich über „Rückgängig“ zurückholen');
    }
  });
  document.body.addEventListener('change', (e) => {
    const t = e.target;
    if (t && t.dataset && t.dataset.xVkredit) { ls.set('cf-verm-kredit', t.checked ? '1' : '0'); t.blur(); renderCockpit(); renderGuthaben(); return; }
    if (t && t.dataset && t.dataset.xKrate) {
      const id = t.dataset.xKrate, g = G(), v = numDe(t.value), n = v === null ? 0 : v;
      if (!(n >= 0)) { showToast('Bitte einen Betrag ab 0 eintragen'); return; }
      pushHistory();
      { const rk = konten().find(x => x.id === id); if (rk && rateOf(rk) !== n) rateMerken(rk); }
      if (KRRATE[id]) { if (state.kredit && state.kredit.params) state.kredit.params[KRRATE[id]] = n; }
      else { const k = g.konten.find(x => x.id === id); if (k) {
        const cur = ym(new Date()), e = einzahlungen(k, cur);
        if (e != null && cur > k.eingezahltBis) { k.eingezahlt = Math.round(e * 100) / 100; k.eingezahltBis = cur; }
        if (n > 0) k.sparrate = n; else delete k.sparrate; } }
      saveState(); render();
      if (typeof window.renderKredit === 'function') window.renderKredit();
      const rs = $('x-ratesum'); if (rs) rs.textContent = rateSumText();
      return;
    }
    if (t && t.dataset && t.dataset.xVmsel) { gVm = t.value; t.blur(); renderGuthaben(); return; }
    if (t && t.dataset && t.dataset.xKinh) {
      const id = t.dataset.xKinh, g = G();
      pushHistory();
      if (KR.some(k => k[0] === id)) { if (!g.krInhaber || typeof g.krInhaber !== 'object') g.krInhaber = {}; g.krInhaber[id] = t.value; }
      else { const k = g.konten.find(x => x.id === id); if (k) k.inhaber = t.value; }
      t.blur();
      saveState(); render();
      return;
    }
    if (t && t.name === 'monat' && t.form && t.form.id === 'x-gform' && /^\d{4}-\d{2}$/.test(t.value)) { gMonth = t.value; t.blur(); renderGuthaben(); }
  });
  document.body.addEventListener('submit', (e) => {
    if (e.target.id === 'x-gform') { e.preventDefault(); saveGuthaben(e.target); return; }
    if (e.target.id !== 'x-kform') return;
    e.preventDefault();
    const el = e.target.elements, name = el.namedItem('name').value.trim(), typ = el.namedItem('typ').value, inhaber = el.namedItem('inhaber').value, notiz = el.namedItem('notiz').value.trim(), zweck = el.namedItem('zweck').value.trim();
    if (!name) return;
    const ezF = el.namedItem('eingezahlt'), ezBF = el.namedItem('eingezahltBis');
    const ez = ezF && !ezF.disabled ? numDe(ezF.value) : null, ezBis = ezBF ? ezBF.value : '';
    if (ez !== null && !(ez >= 0)) { showToast('„Eingezahlt bisher“: bitte einen Betrag ab 0 eintragen'); return; }
    if (ez !== null && !/^\d{4}-\d{2}$/.test(ezBis)) { showToast('Bitte den Monat zu „Eingezahlt bisher“ wählen'); return; }
    const setEz = k => { if (ez !== null) { k.eingezahlt = ez; k.eingezahltBis = ezBis; } else { delete k.eingezahlt; delete k.eingezahltBis; } };
    pushHistory();
    const g = G(), alt = gKEdit ? g.konten.find(k => k.id === gKEdit) : null;
    if (gKEdit && KR.some(k => k[0] === gKEdit)) {
      if (!g.krNamen || typeof g.krNamen !== 'object') g.krNamen = {};
      g.krNamen[gKEdit] = name;
      if (!g.krInhaber || typeof g.krInhaber !== 'object') g.krInhaber = {};
      g.krInhaber[gKEdit] = inhaber;
      gKEdit = null;
      if (document.activeElement) document.activeElement.blur();
      saveState(); render();
      if (typeof window.renderKredit === 'function') window.renderKredit();
      return;
    }
    if (alt) { alt.name = name; alt.typ = typ; alt.inhaber = inhaber; if (notiz) alt.notiz = notiz; else delete alt.notiz; if (zweck) alt.zweck = zweck; else delete alt.zweck; setEz(alt); } else { const neu = { id: 'g_' + Date.now().toString(36), name, typ, inhaber }; if (notiz) neu.notiz = notiz; if (zweck) neu.zweck = zweck; setEz(neu); g.konten.push(neu); }
    gKEdit = null;
    if (document.activeElement) document.activeElement.blur();
    saveState(); render();
  });

  // ───────── Konten per Ziehen umsortieren ─────────
  {
    let rowKey = null;
    const rowOf = e => e.target.closest ? e.target.closest('tr[data-x-krow]') : null;
    const clearRows = () => document.querySelectorAll('tr[data-x-krow]').forEach(r => r.classList.remove('x-rdrag', 'x-drop-t', 'x-drop-b'));
    document.body.addEventListener('dragstart', (e) => {
      const r = rowOf(e); if (!r || document.body.classList.contains('x-readonly')) return;
      rowKey = r.dataset.xKrow; r.classList.add('x-rdrag');
      if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', rowKey); } catch (err) {} }
    });
    document.body.addEventListener('dragover', (e) => {
      if (!rowKey) return;
      const r = rowOf(e); if (!r) return;
      e.preventDefault();
      document.querySelectorAll('tr[data-x-krow]').forEach(x => x.classList.remove('x-drop-t', 'x-drop-b'));
      if (r.dataset.xKrow === rowKey) return;
      const b = r.getBoundingClientRect();
      r.classList.add(e.clientY < b.top + b.height / 2 ? 'x-drop-t' : 'x-drop-b');
    });
    document.body.addEventListener('drop', (e) => {
      if (!rowKey) return;
      const r = rowOf(e), key = rowKey; rowKey = null;
      if (!r) { clearRows(); return; }
      e.preventDefault();
      if (r.dataset.xKrow !== key) {
        const b = r.getBoundingClientRect(), after = e.clientY >= b.top + b.height / 2;
        const ids = konten().map(k => k.id).filter(id => id !== key);
        ids.splice(ids.indexOf(r.dataset.xKrow) + (after ? 1 : 0), 0, key);
        pushHistory();
        G().reihenfolge = ids;
        if (document.activeElement) document.activeElement.blur();
        saveState(); render();
      } else clearRows();
    });
    document.body.addEventListener('dragend', () => { rowKey = null; clearRows(); });
  }

  // ───────── Ziehen mit dem Finger: Leiste im „Mehr“-Menü und Konten (über den Griff) ─────────
  {
    let d = null;
    const navRows = () => Array.from(document.querySelectorAll('#nav-sheet .nav-edit-row'));
    const cfgOf = (el, mouse) => {
      if (!el.closest) return null;
      const nr = el.closest('.nav-edit-row');
      if (nr && !el.closest('button') && nr.querySelector('[data-nav-move]')) return { row: nr, rows: navRows, key: r => r.querySelector('[data-nav-move]').dataset.navMove,
        commit: (key, ziel, after) => { const o = navOrder().filter(k => k !== key); o.splice(o.indexOf(ziel) + (after ? 1 : 0), 0, key); ls.set('cf-nav', JSON.stringify(o)); renderBottomNav(); renderNavSheet(); } };
      const grip = !mouse && el.closest('.x-grip'), kr = grip && grip.closest('tr[data-x-krow]');
      if (kr) return { row: kr, rows: () => Array.from(document.querySelectorAll('tr[data-x-krow]')), key: r => r.dataset.xKrow,
        commit: (key, ziel, after) => { const ids = konten().map(k => k.id).filter(id => id !== key); ids.splice(ids.indexOf(ziel) + (after ? 1 : 0), 0, key); pushHistory(); G().reihenfolge = ids; if (document.activeElement) document.activeElement.blur(); saveState(); render(); } };
      return null;
    };
    const clear = () => { if (d) d.c.rows().forEach(r => r.classList.remove('x-rdrag', 'x-drop-t', 'x-drop-b')); };
    document.addEventListener('pointerdown', (e) => {
      if (document.body.classList.contains('x-readonly')) return;
      const c = cfgOf(e.target, e.pointerType === 'mouse'); if (!c) return;
      d = { c, key: c.key(c.row), y0: e.clientY, moved: false, ziel: null, after: false };
    });
    document.addEventListener('pointermove', (e) => {
      if (!d) return;
      if (!d.moved && Math.abs(e.clientY - d.y0) < 6) return;
      d.moved = true;
      if (e.cancelable) e.preventDefault();
      const rows = d.c.rows(); if (!rows.length) return;
      clear();
      const self = rows.find(r => d.c.key(r) === d.key); if (self) self.classList.add('x-rdrag');
      let t = rows.find(r => { const b = r.getBoundingClientRect(); return e.clientY >= b.top && e.clientY <= b.bottom; });
      if (!t) t = e.clientY < rows[0].getBoundingClientRect().top ? rows[0] : e.clientY > rows[rows.length - 1].getBoundingClientRect().bottom ? rows[rows.length - 1] : null;
      if (!t || d.c.key(t) === d.key) { d.ziel = null; return; }
      const b = t.getBoundingClientRect();
      d.ziel = d.c.key(t); d.after = e.clientY >= b.top + b.height / 2;
      t.classList.add(d.after ? 'x-drop-b' : 'x-drop-t');
    }, { passive: false });
    const ende = (e) => {
      if (!d) return;
      const x = d; clear(); d = null;
      if (e.type === 'pointerup' && x.moved && x.ziel) x.c.commit(x.key, x.ziel, x.after);
    };
    document.addEventListener('pointerup', ende);
    document.addEventListener('pointercancel', ende);
  }

  // ───────── Tab-Leiste am Laptop per Ziehen umsortieren (pro Gerät gespeichert) ─────────
  if (bar) {
    const keys = () => Array.from(bar.querySelectorAll('.tab-btn')).map(b => b.dataset.tab);
    let saved = [];
    try { saved = JSON.parse(ls.get('cf-tabs') || '[]'); } catch (err) {}
    if (Array.isArray(saved) && saved.length) {
      const btns = Array.from(bar.querySelectorAll('.tab-btn'));
      saved.map(k => btns.find(b => b.dataset.tab === k)).filter(Boolean).concat(btns.filter(b => saved.indexOf(b.dataset.tab) < 0)).forEach(b => bar.appendChild(b));
    }
    let dragKey = null;
    const clear = () => bar.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('x-drag', 'x-drop-l', 'x-drop-r'));
    bar.querySelectorAll('.tab-btn').forEach(b => { b.draggable = true; b.title = 'Ziehen, um die Reihenfolge zu ändern'; });
    bar.addEventListener('dragstart', (e) => { const b = e.target.closest && e.target.closest('.tab-btn'); if (!b) return; dragKey = b.dataset.tab; b.classList.add('x-drag'); if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragKey); } catch (err) {} } });
    bar.addEventListener('dragover', (e) => {
      if (!dragKey) return;
      e.preventDefault();
      const b = e.target.closest && e.target.closest('.tab-btn');
      bar.querySelectorAll('.tab-btn').forEach(x => x.classList.remove('x-drop-l', 'x-drop-r'));
      if (!b || b.dataset.tab === dragKey) return;
      const r = b.getBoundingClientRect();
      b.classList.add(e.clientX < r.left + r.width / 2 ? 'x-drop-l' : 'x-drop-r');
    });
    bar.addEventListener('drop', (e) => {
      if (!dragKey) return;
      e.preventDefault();
      const b = e.target.closest && e.target.closest('.tab-btn'), src = bar.querySelector('.tab-btn[data-tab="' + dragKey + '"]');
      if (b && src && b !== src) {
        const r = b.getBoundingClientRect();
        bar.insertBefore(src, e.clientX < r.left + r.width / 2 ? b : b.nextSibling);
        ls.set('cf-tabs', JSON.stringify(keys()));
      }
      dragKey = null; clear();
    });
    bar.addEventListener('dragend', () => { dragKey = null; clear(); });
  }

  if (typeof renderBottomNav === 'function') renderBottomNav();
  renderExtras();
  if (typeof window.renderKredit === 'function') { try { window.renderKredit(); } catch (err) {} }
})();
