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
.x-card { background: var(--bg-elevated); border: 1px solid var(--line); border-radius: var(--radius-lg); padding: 1.1rem 1.25rem; margin-bottom: 1.1rem; }
.x-h { font-family: 'Fraunces', Georgia, serif; font-size: 1.15rem; font-weight: 600; margin: 0 0 0.2rem; }
.x-sub { font-size: 0.78rem; color: var(--ink-soft); margin: 0 0 0.8rem; }
.x-eyebrow { font-size: 0.7rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-muted); }
.x-list { list-style: none; margin: 0.5rem 0 0; padding: 0; }
.x-list li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.2rem 0.8rem; padding: 0.5rem 0; border-top: 1px solid var(--line); font-size: 0.86rem; cursor: pointer; }
.x-list li:first-child { border-top: 0; }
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
.x-form input[name="name"] { flex: 2 1 10rem; } .x-form input[name="wert"] { flex: 1 1 6rem; }
.x-del { border: 0; background: none; cursor: pointer; color: var(--ink-soft); font-size: 0.9rem; }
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
  function autoVermoegen() {
    const k = state.kredit, rows = [];
    if (k && Array.isArray(k.staende) && k.staende.length) {
      const s = k.staende[k.staende.length - 1], stand = 'Stand ' + mmY(s.monat);
      rows.push({ name: 'Trade Republic Cash', typ: 'Cash', wert: s.cash, stand, auto: true });
      rows.push({ name: 'Trade Republic Portfolio', typ: 'Depot', wert: s.tr, stand, auto: true });
      rows.push({ name: 'ING-Depot Kreditablösung', typ: 'Depot', wert: s.ing, stand, auto: true });
    }
    if (k && k.params) {
      if (k.params.kleinSaldo > 0) rows.push({ name: 'Hauskredit klein', typ: 'Schuld', wert: k.params.kleinSaldo, stand: 'laut Einstellungen', auto: true });
      if (k.params.grossSaldo > 0) rows.push({ name: 'Hauskredit groß', typ: 'Schuld', wert: k.params.grossSaldo, stand: 'laut Einstellungen', auto: true });
    }
    return rows;
  }
  function vermoegenRows() {
    return autoVermoegen().concat((state.vermoegen || []).map(v => ({ id: v.id, name: v.name, typ: v.typ, wert: Number(v.wert) || 0, stand: v.stand ? 'Stand ' + fmtDateDe(v.stand) : '' })));
  }
  function netto(rows) { return rows.reduce((s, r) => s + (r.typ === 'Schuld' ? -r.wert : r.wert), 0); }

  const snapKeys = { einnahmen: 'Einnahme', positionen: 'Ausgabe', versicherungen: 'Versicherung', abos: 'Abo' };
  function snapshot() {
    const o = {};
    Object.keys(snapKeys).forEach(k => { o[k] = {}; (state[k] || []).forEach(it => { o[k][it.id] = { n: (it.versicherer ? it.versicherer + ' ' : '') + (it.bezeichnung || ''), b: Number(it.betrag) || 0, p: Number(it.proJahr) || 0, a: !!it.aktiv }; }); });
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
    (state.versicherungen || []).forEach(v => { if ((v.offen || '').trim()) items.push({ d: v.offenBis || '', chip: 'Offen', text: v.versicherer + ' · ' + v.bezeichnung + ': ' + v.offen, tab: 'versicherungen', always: true }); });
    (state.abos || []).forEach(a => {
      if (a.aktiv && typeof aboNaechste === 'function') { const n = aboNaechste(a); const d = n instanceof Date ? ymd(n) : (typeof n === 'string' ? n : ''); if (d && d <= lim) items.push({ d, chip: 'Abo', text: a.bezeichnung + ' verlängert sich (' + fmtEur(Number(a.betrag) || 0) + ')', tab: 'abos' }); }
      if (a.endet && a.endet >= t0 && a.endet <= lim) items.push({ d: a.endet, chip: 'Abo', text: a.bezeichnung + ' läuft aus', tab: 'abos' });
    });
    const k = state.kredit;
    if (k && k.params && Array.isArray(k.staende)) {
      const tag = Number(k.params.tag) || 20, cur = ym(today);
      if (!k.staende.some(s => s.monat === cur)) items.push({ d: cur + '-' + pad(tag), chip: 'Depot', text: 'Depotstände für ' + mmY(cur) + ' eintragen', tab: 'kredit' });
      [['kleinEnde', 'kleiner Kredit'], ['grossEnde', 'großer Kredit']].forEach(x => {
        const e = k.params[x[0]]; if (!/^\d{4}-\d{2}$/.test(e || '')) return;
        const dt = new Date(Number(e.slice(0, 4)), Number(e.slice(5)) - 1 - (Number(k.params.vorlauf) || 24), 1), d = ymd(dt);
        if (d >= t0 && d <= lim) items.push({ d, chip: 'Kredit', text: 'Sicherungsfrist ' + x[1] + ' beginnt (Zinsbindung endet ' + mmY(e) + ')', tab: 'kredit' });
      });
    }
    (state.freistellungen || []).forEach(f => { const frei = (Number(f.betrag) || 0) - (Number(f.verbraucht) || 0); if (Number(f.betrag) > 0 && frei <= 0) items.push({ d: '', chip: 'FSA', text: 'Freistellungsauftrag ' + (f.bezeichnung || '') + ' ist ausgeschöpft', tab: 'freistellungen', always: true }); });
    return items.filter(i => i.always || (i.d && i.d <= lim)).sort((a, b) => (a.d || '9999') < (b.d || '9999') ? -1 : 1).map(i => Object.assign(i, { late: i.d && i.d < t0 }));
  }
  function renderUpcoming() {
    const it = upcoming();
    up.innerHTML = '<div class="x-card" style="margin-bottom:0"><div class="x-eyebrow">Was steht an · nächste 60 Tage</div>' + (it.length ?
      '<ul class="x-list">' + it.map(i => '<li data-x-go="' + i.tab + '"><span class="x-date' + (i.late ? ' late' : '') + '">' + (i.d ? fmtDateDe(i.d) : 'ohne Termin') + '</span><span class="x-chip">' + i.chip + '</span><span>' + esc(i.text) + '</span></li>').join('') + '</ul>' :
      '<div class="x-sub" style="margin:0.5rem 0 0">Nichts fällig.</div>') + '</div>';
  }

  // ───────── 2. Jahreskalender ─────────
  let calSel = new Date().getMonth();
  function calendar() {
    const months = Array.from({ length: 12 }, () => ({ extra: 0, items: [] }));
    let base = 0, unknown = 0; const unk = [];
    const add = (it, label, monat) => {
      if (!it.aktiv) return;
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
    const act = (state.versicherungen || []).filter(v => v.aktiv), set = [];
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
  let vEdit = null;
  function renderVermoegen() {
    const ed = vEdit ? (state.vermoegen || []).find(v => v.id === vEdit) : null;
    if (!ed) vEdit = null;
    const sel = t => '<option' + (ed && ed.typ === t ? ' selected' : '') + '>' + t + '</option>';
    const rows = vermoegenRows(), n = netto(rows), cur = ym(new Date());
    const hist = (state.vermoegenHistory || []).filter(h => h.monat < cur), prev = hist[hist.length - 1];
    const sum = t => rows.filter(r => r.typ === t).reduce((s, r) => s + r.wert, 0);
    return '<div class="x-card"><h3 class="x-h">Vermögen</h3><p class="x-sub">Depots und Kredite kommen aus der Kreditablösung. Alles andere trägst du unten selbst ein, zum Beispiel weitere Depots, Rückkaufswerte oder das Haus.</p>' +
      '<div class="x-grid" style="margin-bottom:0.9rem"><div class="x-kpi"><div class="x-eyebrow">Nettovermögen</div><div class="v">' + eur0(n) + '</div><div class="d">' + (prev ? (n - prev.netto >= 0 ? '+' : '−') + eur0(Math.abs(n - prev.netto)) + ' seit ' + mmY(prev.monat) : 'Verlauf wird ab jetzt monatlich festgehalten') + '</div></div>' +
      '<div class="x-kpi"><div class="x-eyebrow">Guthaben</div><div class="v">' + eur0(n + sum('Schuld')) + '</div><div class="d">Depots ' + eur0(sum('Depot')) + ' · Cash ' + eur0(sum('Cash')) + '</div></div>' +
      '<div class="x-kpi"><div class="x-eyebrow">Schulden</div><div class="v">' + eur0(sum('Schuld')) + '</div><div class="d">&nbsp;</div></div></div>' +
      '<div class="x-scroll"><table class="x-table"><thead><tr><th>Posten</th><th>Art</th><th class="num">Wert</th><th>Stand</th><th></th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + esc(r.name) + '</td><td class="x-muted">' + esc(r.typ) + '</td><td class="num">' + (r.typ === 'Schuld' ? '−' : '') + fmtEur(r.wert) + '</td><td class="x-muted">' + esc(r.stand || '') + '</td><td>' + (r.id ? '<button type="button" class="x-del x-edit" data-x-vedit="' + esc(r.id) + '" title="Bearbeiten">✎</button><button type="button" class="x-del x-edit" data-x-vdel="' + esc(r.id) + '" title="Löschen">✕</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>' +
      '<form class="x-form x-edit" id="x-vform"><input name="name" placeholder="Posten, z.B. Scalable grow grow grow" required value="' + (ed ? esc(ed.name) : '') + '"><select name="typ">' + ['Depot', 'Cash', 'Police', 'Immobilie', 'Sonstiges', 'Schuld'].map(sel).join('') + '</select><input name="wert" type="number" step="0.01" placeholder="Wert in €" required value="' + (ed ? esc(ed.wert) : '') + '"><input name="stand" type="date" value="' + (ed ? ymd(new Date()) : '') + '"><button class="x-btn dark" type="submit">' + (ed ? 'Speichern' : 'Hinzufügen') + '</button>' + (ed ? '<button class="x-btn" type="button" data-x-vcancel="1">Abbrechen</button>' : '') + '</form>' +
      (ed ? '<p class="x-sub" style="margin:0.5rem 0 0">Du bearbeitest „' + esc(ed.name) + '“. Das Datum steht auf heute, weil du vermutlich einen neuen Stand einträgst.</p>' : '') + '</div>';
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
    const keep = document.activeElement && el.contains(document.activeElement) && document.activeElement.form && document.activeElement.form.id === 'x-vform';
    if (keep) return;
    el.innerHTML = renderKpis() + renderCalendar() + renderVermoegen() + renderCover() + renderLog() + renderModes();
  }
  function renderExtras() {
    if (state !== lastRef && !simBackup) { lastRef = state; lastSnap = snapshot(); }
    try { renderUpcoming(); renderCockpit(); renderSimbar(); } catch (err) { console.warn('extras render:', err); }
  }
  const origRender = window.render;
  window.render = function () { const r = origRender.apply(this, arguments); renderExtras(); return r; };

  // ───────── Bedienung ─────────
  document.body.addEventListener('click', (e) => {
    const t = e.target;
    const go = t.closest && t.closest('[data-x-go]');
    if (go && typeof goTab === 'function') { goTab(go.dataset.xGo); return; }
    const cal = t.closest && t.closest('[data-x-cal]');
    if (cal) { calSel = Number(cal.dataset.xCal); renderCockpit(); return; }
    if (t.dataset && t.dataset.xSim) { setSim(t.dataset.xSim === '1'); return; }
    if (t.dataset && t.dataset.xRo) { if (simBackup) setSim(false); readOnly = true; ls.set('cf-readonly', '1'); render(); return; }
    if (t === ropill) { readOnly = false; ls.set('cf-readonly', '0'); render(); return; }
    if (t.dataset && t.dataset.xVedit) {
      vEdit = t.dataset.xVedit;
      if (document.activeElement) document.activeElement.blur();
      renderCockpit();
      const w = document.querySelector('#x-vform [name="wert"]');
      if (w) { w.focus(); w.select(); }
      return;
    }
    if (t.dataset && t.dataset.xVcancel) { vEdit = null; if (document.activeElement) document.activeElement.blur(); renderCockpit(); return; }
    if (t.dataset && t.dataset.xVdel) {
      if (vEdit === t.dataset.xVdel) vEdit = null;
      if (document.activeElement) document.activeElement.blur();
      pushHistory();
      state.vermoegen = (state.vermoegen || []).filter(v => v.id !== t.dataset.xVdel);
      saveState(); render();
    }
  });
  document.body.addEventListener('submit', (e) => {
    if (e.target.id !== 'x-vform') return;
    e.preventDefault();
    const el = e.target.elements, name = el.namedItem('name').value.trim(), wert = parseFloat(el.namedItem('wert').value);
    if (!name || !(wert >= 0)) return;
    pushHistory();
    if (!Array.isArray(state.vermoegen)) state.vermoegen = [];
    const neu = { name, typ: el.namedItem('typ').value, wert, stand: el.namedItem('stand').value || ymd(new Date()) };
    const alt = vEdit ? state.vermoegen.find(v => v.id === vEdit) : null;
    if (alt) Object.assign(alt, neu); else state.vermoegen.push(Object.assign({ id: 'vm_' + Date.now().toString(36) }, neu));
    vEdit = null;
    if (document.activeElement) document.activeElement.blur();
    saveState(); render();
  });

  if (typeof renderBottomNav === 'function') renderBottomNav();
  renderExtras();
})();
