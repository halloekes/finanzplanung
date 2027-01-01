// plus.js – Graphen je Konto, Abgleich mit dem Bankexport, Hochrechnung zur Rente, Notfall-Blatt.
// Nutzt window.CF aus extras.js. Persönliche Werte stehen nur in der Daten-Datei, nie im Code:
// state.guthaben.historie, state.guthaben.ohneStand, state.abgleich, state.ausblick, state.notfall.
(function () {
  'use strict';
  if (typeof state === 'undefined' || !window.CF) return;
  const CF = window.CF, { esc, eur0, pct, mmY, ym, ymd, pad, mIdx, numDe } = CF;
  const $ = id => document.getElementById(id);
  const iM = i => Math.floor(i / 12) + '-' + pad(i % 12 + 1);
  const FARBE = { wert: '#1f7a4d', ohne: '#b07a1e', grau: '#8a837b' };
  const commit = () => { saveState(); render(); };
  const blur = () => { if (document.activeElement) document.activeElement.blur(); };
  const tippt = el => { const a = document.activeElement; return a && el.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName); };

  const st = document.createElement('style');
  st.textContent = `
/* Tabellen auch auf Tablet und Handy quer seitlich wischbar, statt rechts abgeschnitten */
.data-table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.p-charts { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.4rem 1.6rem; margin-top: 0.6rem; }
.p-chart { min-width: 0; } .p-chart h4 { margin: 0; font-size: 0.92rem; font-weight: 600; }
.p-chart .z { font-size: 0.76rem; color: var(--ink-muted); margin: 0.1rem 0 0.3rem; }
.p-svg { display: block; width: 100%; height: auto; touch-action: pan-y; } .p-svg text { font: 10px 'JetBrains Mono', monospace; fill: var(--ink-muted); }
.p-leg { display: flex; flex-wrap: wrap; gap: 0.3rem 1.1rem; font-size: 0.78rem; color: var(--ink-muted); }
.p-leg i { display: inline-block; width: 18px; height: 0; border-top: 2px solid; vertical-align: middle; margin-right: 0.4rem; }
#p-tip { position: fixed; z-index: 90; pointer-events: none; background: var(--bg-elevated); border: 1px solid var(--line-strong); border-radius: 8px; box-shadow: var(--shadow); padding: 0.45rem 0.65rem; font-size: 0.76rem; }
#p-tip b { font-family: 'JetBrains Mono', monospace; } #p-tip div { display: flex; align-items: center; gap: 0.4rem; } #p-tip i { width: 12px; border-top: 2px solid; }
.p-meter { height: 8px; border-radius: 999px; background: var(--bg-subtle); overflow: hidden; margin: 0.6rem 0 0.3rem; } .p-meter span { display: block; height: 100%; background: ${FARBE.wert}; border-radius: 999px; }
.p-in { font: inherit; font-size: 0.86rem; padding: 0.4rem 0.55rem; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--bg); min-width: 0; }
textarea.p-in { width: 100%; min-height: 8rem; line-height: 1.5; }
.p-felder { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.7rem 1rem; margin: 0.8rem 0; } .p-felder label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.8rem; }
.p-st { font-weight: 600; white-space: nowrap; } .p-st.rot { color: var(--warning); } .p-st.gold { color: #8a5f14; } .p-st.ok { color: var(--accent); }
.p-akt { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; } .p-akt select { max-width: 15rem; }
.p-nf h3 { margin-top: 0; } .p-nf li { margin-bottom: 0.35rem; line-height: 1.5; } .p-nf ol, .p-nf ul { margin: 0.3rem 0 0 1.2rem; }
details.p-det { margin-top: 1.1rem; } details.p-det summary { cursor: pointer; font-size: 0.86rem; font-weight: 600; }
body.x-readonly .p-edit { display: none !important; }
@media print {
  body.p-druck > *:not(main):not(.container) { display: none !important; }
  body.p-druck .p-noprint, body.p-druck #x-upcoming, body.p-druck .breakdown, body.p-druck .p-edit { display: none !important; }
  body.p-druck .tab-content { display: none !important; } body.p-druck #x-notfall { display: block !important; page-break-before: auto; }
  body.p-druck .x-card { border: 0; padding: 0; margin-bottom: 1rem; } body.p-druck .x-table { font-size: 9pt; } body.p-druck tr { page-break-inside: avoid; } body.p-druck h3 { page-break-after: avoid; }
}`;
  document.head.appendChild(st);

  // ───────── Liniengrafik (SVG) mit Fadenkreuz ─────────
  const charts = {}; let cId = 0;
  const pz = v => (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
  function linie(serien, opt) {
    opt = opt || {};
    const W = opt.w || 340, H = opt.h || 170, L = 56, R = opt.r || 10, T = 10, B = 22;
    const xs = [...new Set(serien.flatMap(s => s.pts.map(p => p.x)))].sort((a, b) => a - b), ys = serien.flatMap(s => s.pts.map(p => p.y)).filter(y => y != null);
    let lo = Math.min(...ys), hi = Math.max(...ys);
    if (opt.null0) lo = Math.min(0, lo);
    const roh = (hi - lo || Math.abs(hi) * 0.1 || 1) / 3, p10 = Math.pow(10, Math.floor(Math.log10(roh))), step = [1, 2, 2.5, 5, 10].map(f => f * p10).find(v => v >= roh);
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi = lo + step;
    const x0 = xs[0], x1 = xs[xs.length - 1], X = x => L + (W - L - R) * (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)), Y = y => T + (H - T - B) * (1 - (y - lo) / (hi - lo));
    const kurz = opt.pct ? (v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %') : v => v && hi >= 1e6 ? (v / 1e6).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' Mio' : step < 1000 ? (v / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' T' : Math.round(v / 100) / 10 % 1 ? (v / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' T' : Math.round(v / 1000).toLocaleString('de-DE') + ' T';
    let g = '';
    for (let v = lo; v <= hi + step / 2; v += step) g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="' + (opt.pct && Math.abs(v) < step / 1e6 ? '#a8a29e' : '#e8e2d8') + '"/><text x="' + (L - 6) + '" y="' + (Y(v) + 3).toFixed(1) + '" text-anchor="end">' + kurz(v) + '</text>';
    const xl = opt.jahre ? (i => String(Math.floor(i / 12))) : (i => mmY(iM(i)));
    g += '<text x="' + X(x0) + '" y="' + (H - 6) + '" text-anchor="start">' + xl(x0) + '</text>' + (x1 !== x0 ? '<text x="' + X(x1) + '" y="' + (H - 6) + '" text-anchor="end">' + xl(x1) + '</text>' : '');
    const seg = (a, b, s, d) => '<path d="M' + X(a.x).toFixed(1) + ' ' + Y(a.y).toFixed(1) + 'L' + X(b.x).toFixed(1) + ' ' + Y(b.y).toFixed(1) + '" stroke="' + s.farbe + '" stroke-width="2" stroke-linecap="round" fill="none"' + (d ? ' stroke-dasharray="3 5"' : '') + '/>';
    serien.forEach(s => {
      for (let i = 1; i < s.pts.length; i++) { const a = s.pts[i - 1], b = s.pts[i]; if (a.y != null && b.y != null) g += seg(a, b, s, b.luecke || s.dash); }
      const l = s.pts.filter(p => p.y != null).pop(); if (l) { g += '<circle cx="' + X(l.x).toFixed(1) + '" cy="' + Y(l.y).toFixed(1) + '" r="4" fill="' + s.farbe + '" stroke="#fff" stroke-width="2"/>'; if (s.label) g += '<text x="' + (X(l.x) + 9).toFixed(1) + '" y="' + (Y(l.y) + 3).toFixed(1) + '">' + esc(s.label) + '</text>'; }
    });
    const id = 'c' + (++cId); charts[id] = { serien, xs, X, xl: i => opt.jahre ? 'Ende ' + Math.floor(i / 12) : mmY(iM(i)), W, fmt: opt.pct ? pz : eur0 };
    return '<svg class="p-svg" data-p-chart="' + id + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opt.titel || 'Verlauf') + '">' + g + '<line class="p-x" y1="' + T + '" y2="' + (H - B) + '" stroke="#6b6660" stroke-width="1" visibility="hidden"/></svg>';
  }
  const tip = document.createElement('div'); tip.id = 'p-tip'; tip.hidden = true; document.body.appendChild(tip);
  let tipSvg = null;
  const tipAus = () => { tip.hidden = true; if (tipSvg) { const x = tipSvg.querySelector('.p-x'); if (x) x.setAttribute('visibility', 'hidden'); tipSvg = null; } };
  const zeig = e => {
    const s = e.target.closest && e.target.closest('svg[data-p-chart]'), c = s && charts[s.dataset.pChart];
    if (tipSvg && tipSvg !== s) tipAus();
    if (!c) return;
    const r = s.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * c.W, x = c.xs.reduce((a, b) => Math.abs(c.X(b) - mx) < Math.abs(c.X(a) - mx) ? b : a);
    const h = s.querySelector('.p-x'); h.setAttribute('x1', c.X(x)); h.setAttribute('x2', c.X(x)); h.setAttribute('visibility', 'visible'); tipSvg = s;
    tip.textContent = ''; const k = document.createElement('div'); k.textContent = c.xl(x); tip.appendChild(k);
    c.serien.forEach(q => { const p = q.pts.find(y => y.x === x); if (!p || p.y == null) return; const d = document.createElement('div'), i = document.createElement('i'), b = document.createElement('b'), n = document.createElement('span'); i.style.color = q.farbe; b.textContent = c.fmt(p.y); n.textContent = q.name; d.append(i, b, n); tip.appendChild(d); });
    tip.hidden = false; tip.style.left = Math.max(6, Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 6)) + 'px'; tip.style.top = Math.max(6, e.clientY - tip.offsetHeight - 12) + 'px';
  };
  document.addEventListener('pointermove', zeig); document.addEventListener('pointerdown', zeig); window.addEventListener('scroll', tipAus, true);

  // ───────── Entwicklung je Konto ─────────
  // Punkte: Monatsstände plus nachgetragene ältere Stände (historie[Konto][Monat] = [Wert, eingezahlt gesamt oder null]).
  const hist = () => { const g = CF.G(); if (!g.historie || typeof g.historie !== 'object') g.historie = {}; return g.historie; };
  function reihe(k) {
    const h = (CF.G().historie || {})[k.id] || {}, set = {};
    Object.keys(h).forEach(m => { set[m] = { m, w: Number(h[m][0]), e: h[m][1] == null ? null : Number(h[m][1]) }; });
    CF.monate().forEach(m => { const w = CF.wertIn(k, m); if (w != null) set[m] = { m, w, e: set[m] ? set[m].e : null }; });
    const r = Object.keys(set).sort().map(m => set[m]);
    r.forEach(p => { if (p.e == null) p.e = CF.einzahlungen(k, p.m); });
    // Bei den Depots der Kreditablösung steht der bis zum ersten Stand eingezahlte Betrag in deren Einstellungen.
    const KP = state.kredit && state.kredit.params;
    if (r.length && KP && r[0].e == null && CF.krStaende().length && r[0].m === CF.krStaende()[0].monat) { const x = k.kr === 'tr' ? KP.trEingezahlt : k.kr === 'ing' ? KP.ingEingezahlt : 0; if (Number(x) > 0) r[0].e = Number(x); }
    // Rendite ohne Einzahlungen in %: je Zeitraum Wertveränderung minus Einzahlungen, geteilt durch das angelegte Geld, dann verkettet.
    // Monatlich gilt die Rate als am Monatsanfang eingezahlt, über längere Lücken im Schnitt zur Hälfte.
    let f = 1, offen = false; const abStart = r.length > 0 && r[0].e > 0;
    if (abStart) f = r[0].w / r[0].e;
    r.forEach((p, i) => {
      if (i) {
        const v = r[i - 1], n = mIdx(p.m) - mIdx(v.m);
        p.luecke = n > 3;
        let zu = null;
        if (i > 1 || !k.kr) { if (p.e != null && v.e != null) zu = p.e - v.e; }
        if (zu == null && n <= 3) { zu = CF.summeRaten(k, v.m, p.m); if (k.kr === 'tr' || k.kr === 'ing') CF.krStaende().forEach(x => { if (x.monat === p.m) zu += Number(k.kr === 'tr' ? x.kaufTr : x.kaufIng) || 0; }); }
        const basis = zu == null ? 0 : v.w + (n > 1 ? zu / 2 : zu);
        if (zu == null || !(basis > 0)) offen = true; else f *= 1 + (p.w - v.w - zu) / basis;
      }
      p.o = offen ? null : (f - 1) * 100;
    });
    return { r, offen, abStart };
  }
  function graphen() {
    const el = $('x-graphen'); if (!el) return;
    const mit = [], ohne = [];
    CF.konten().forEach(k => { const x = reihe(k); (x.r.length > 1 ? mit : ohne).push({ k, x }); });
    const karte = ({ k, x }) => {
      const pts = f => x.r.map(q => ({ x: mIdx(q.m), y: q[f], luecke: q.luecke })), l = x.r[x.r.length - 1], lo = x.r.filter(q => q.o != null).pop(), bargeld = k.id === 'kr_cash' || k.typ === 'Cash' || /\bcash\b/i.test(k.name), gew = l.e != null ? l.w - l.e : null;
      return '<div class="p-chart"><h4>' + esc(k.name) + '</h4><p class="z"><b>Wert:</b> ' + fmtEur(l.w) + ' im ' + mmY(l.m) + (gew != null && !bargeld ? ', davon ' + (gew >= 0 ? '+' : '−') + eur0(Math.abs(gew)) + ' Gewinn' : '') + '</p>' + linie([{ name: 'Wert mit Einzahlungen', farbe: FARBE.wert, pts: pts('w') }], { titel: 'Wert ' + k.name, h: 150 }) +
        (bargeld ? '' : '<p class="z" style="margin-top:0.5rem"><b>Rendite ohne Einzahlungen:</b> ' + pz(lo.o) + (x.abStart ? ' seit Start' : ' seit ' + mmY(x.r[0].m)) + (x.offen ? ' bis ' + mmY(lo.m) : '') + '</p>' + linie([{ name: 'Rendite ohne Einzahlungen', farbe: FARBE.ohne, pts: pts('o') }], { titel: 'Rendite ' + k.name, h: 130, pct: true, null0: true })) +
        (x.r.some(q => q.luecke) ? '<p class="z">Gestrichelt: Aus dieser Zeit fehlen Monatswerte. Echt sind nur Anfang und Ende.</p>' : '') +
        (x.offen && !bargeld && !k.kr ? '<p class="z">Die Rendite endet, weil die Einzahlungen danach fehlen. <button type="button" class="x-btn p-edit" data-x-kedit="' + esc(k.id) + '">„Eingezahlt bisher“ eintragen</button></p>' : '') + '</div>';
    };
    const offenDet = el.querySelector('details') && el.querySelector('details').open;
    if (tippt(el)) return;
    el.innerHTML = '<div class="x-card"><h3 class="x-h">Entwicklung je Konto</h3><p class="x-sub">Oben der Wert in Euro mit allen Einzahlungen. Darunter die Rendite in Prozent: nur das, was der Markt gebracht hat, nach Gebühren. Neue Einzahlungen verändern sie nicht.</p>' +
      (mit.length ? '<div class="p-charts">' + mit.map(karte).join('') + '</div>' : '') +
      (ohne.length ? '<p class="x-sub" style="margin:1.1rem 0 0">Noch kein Graph, weil es erst höchstens einen Stand gibt: ' + ohne.map(o => esc(o.k.name)).join(', ') + '.</p>' : '') +
      '<details class="p-det p-edit"' + (offenDet ? ' open' : '') + '><summary>Ältere Stände nachtragen</summary><p class="x-sub" style="margin:0.6rem 0">Eine Zeile je Monat: Monat, Wert und, falls bekannt, alles bis dahin Eingezahlte. Beispiel: <b>06/2025; 41.200; 38.100</b>. Die Werte erscheinen nur in den Graphen, nicht im Verlauf und nicht in den Summen.</p>' +
      '<form id="p-hform"><select name="konto" class="p-in">' + CF.konten().map(k => '<option value="' + esc(k.id) + '">' + esc(k.name) + '</option>').join('') + '</select><textarea name="text" class="p-in" style="margin:0.6rem 0" placeholder="06/2025; 41.200; 38.100"></textarea><button class="x-btn dark" type="submit">Nachtragen</button></form></details></div>';
  }
  function nachtragen(f) {
    const id = f.elements.konto.value, out = {}; let n = 0;
    for (const z of f.elements.text.value.split('\n')) {
      if (!z.trim()) continue;
      const t = z.split(/[;\t]/).map(x => x.trim()), m = /^(\d{1,2})[/.](\d{4})$/.exec(t[0]), w = numDe(t[1]), e = t[2] ? numDe(t[2]) : null;
      if (!m || Number(m[1]) < 1 || Number(m[1]) > 12 || !(w >= 0) || w === null || (e !== null && !(e >= 0))) { showToast('Diese Zeile verstehe ich nicht: ' + z.trim()); return; }
      out[m[2] + '-' + pad(m[1])] = [w, e]; n++;
    }
    if (!n) { showToast('Bitte mindestens eine Zeile eintragen'); return; }
    pushHistory(); const h = hist(); h[id] = Object.assign(h[id] || {}, out); f.elements.text.value = ''; blur(); commit(); showToast(n === 1 ? '1 Stand nachgetragen' : n + ' Stände nachgetragen');
  }

  // ───────── Abgleich mit dem Bankexport ─────────
  let umsaetze = null, dateien = [];
  const A = () => { if (!state.abgleich || typeof state.abgleich !== 'object') state.abgleich = {}; if (!Array.isArray(state.abgleich.regeln)) state.abgleich.regeln = []; return state.abgleich; };
  const regeln = () => (state.abgleich && Array.isArray(state.abgleich.regeln)) ? state.abgleich.regeln : [];
  function csv(text, d) {
    const rows = []; let r = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) { const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === d) { r.push(f); f = ''; } else if (c === '\n') { r.push(f); rows.push(r); r = []; f = ''; } else if (c !== '\r') f += c; }
    if (f || r.length) { r.push(f); rows.push(r); }
    return rows;
  }
  function betragVon(t) { t = String(t || '').replace(/[^\d.,+\-−]/g, '').replace('−', '-'); const k = t.lastIndexOf(','), p = t.lastIndexOf('.'); if (k > p) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, ''); const n = parseFloat(t); return isFinite(n) ? n : null; }
  function datumVon(t) { let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(t || ''); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]); m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t || ''); return m ? m[0] : null; }
  function lesen(text, name) {
    for (const d of [';', ',']) {
      const rows = csv(text.replace(/^\ufeff/, ''), d), h = rows.findIndex(r => r.some(c => /^(buchung|buchungstag|datum|date)$/i.test(c.trim())) && r.some(c => /^(betrag|amount|betrag \(eur\))$/i.test(c.trim())));
      if (h < 0) continue;
      const kopf = rows[h].map(c => c.trim()), sp = re => kopf.findIndex(c => re.test(c)), iD = sp(/^(buchung|buchungstag|datum|date)$/i), iB = sp(/^(betrag|amount|betrag \(eur\))$/i), iN = sp(/auftraggeber|empf|^name$/i), iT = sp(/buchungstext/i), iZ = sp(/verwendungszweck|beschreibung|description/i);
      const tx = rows.slice(h + 1).map(r => ({ d: datumVon((r[iD] || '').trim()), b: betragVon(r[iB]), n: (r[iN] || '').trim(), t: (r[iT] || '').trim(), z: (r[iZ] || '').trim() })).filter(x => x.d && x.b);
      const bank = d === ',' || /bunq/i.test(name) ? 'bunq' : 'ING';
      return { bank, tx: tx.map(x => Object.assign(x, { bank })) };
    }
    return null;
  }
  const norm = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
  const zahler = x => norm(x.n || x.z).replace(/\b\d+\b/g, '').replace(/\s+/g, ' ').trim();
  const STOP = new Set('gemeinsam monatlich versicherung versicherungen vertrag handy kredit abschlag sparplan konto karte gebuehr gmbh pauschale beispiel haus alte neue neues tarif miete gehalt premium gesamt perfect start zusatz sparen rente rate raten plus mobile digital dienst jahres'.split(' '));
  const PERS = new Set('maria martin pippa filippa lina selina wanitschke nicole philipp'.split(' '));
  const SAMML = [['einnahmen', 1, 'zielkonto', 'Einnahme'], ['positionen', -1, 'quellkonto', 'Ausgabe'], ['versicherungen', -1, 'quellkonto', 'Versicherung'], ['abos', -1, 'quellkonto', 'Abo']];
  const tagPlus = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
  function posten(banken) {
    const out = [];
    SAMML.forEach(([c, sg, kf, art]) => (state[c] || []).forEach(it => {
      const bank = (/^(ING|bunq)/i.exec(it[kf] || '') || [])[1]; if (!bank || !banken.has(/^i/i.test(bank) ? 'ING' : 'bunq')) return;
      const name = (it.versicherer ? it.versicherer + ' ' : '') + it.bezeichnung, w = norm(name + ' ' + (it.zahlweg || '')).split(' ').filter(x => x.length >= 3 && !/^\d+$/.test(x));
      out.push({ key: c + ':' + it.id, c, it, sg, art, name, bank, worte: w.filter(x => x.length >= 4 && !STOP.has(x) && !PERS.has(x)), pers: w.filter(x => PERS.has(x) && x !== 'wanitschke'), nr: String(it.vertragsnummer || '').replace(/\D/g, ''), tx: [] });
    }));
    return out;
  }
  const lebtAm = (it, d) => it.aktiv && !(it.ab && it.ab > tagPlus(d, 6)) && !(it.bis && it.bis < tagPlus(d, -6));
  function abgleichen() {
    const tx = umsaetze, banken = new Set(tx.map(x => x.bank)), P = posten(banken), ds = tx.map(x => x.d).sort(), von = ds[0], bis = ds[ds.length - 1];
    const byKey = {}; P.forEach(p => { byKey[p.key] = p; });
    const frei = [];
    let ignoriert = 0;
    tx.forEach(x => {
      const z = zahler(x), ab = Math.abs(x.b), sg = Math.sign(x.b);
      const rg = regeln().filter(r => r.z === z && r.sg === sg).sort((a, b) => Math.abs((a.b || ab) - ab) - Math.abs((b.b || ab) - ab));
      const ri = rg.find(r => r.ziel !== 'weg' && byKey[r.ziel] && Math.abs(r.b - ab) <= r.b * 0.4); if (ri) { byKey[ri.ziel].tx.push(x); return; }
      if (rg.some(r => r.ziel === 'weg')) { ignoriert++; return; }
      const txt = ' ' + norm(x.n + ' ' + x.t + ' ' + x.z) + ' ', zif = (x.n + x.z).replace(/\D/g, '');
      let best = null, bs = 0;
      P.forEach(p => {
        if (p.sg !== sg) return;
        const soll = Number(p.it.betrag) || 0; if (!soll) return;
        const diff = Math.abs(soll - ab) / soll, hits = Math.min(2, p.worte.filter(w => txt.includes(' ' + w) || (w.length >= 6 && txt.includes(w.slice(0, 6)))).length), nr = p.nr.length >= 6 && zif.includes(p.nr), lebt = lebtAm(p.it, x.d);
        if (!lebt && !((hits || nr) && diff < 0.1)) return;
        const einzig = Math.abs(soll - ab) < 0.005 && (ab >= 250 || Math.round(ab * 100) % 100 !== 0) && !P.some(q => q !== p && q.sg === sg && lebtAm(q.it, x.d) && Math.abs(Number(q.it.betrag) - ab) < 0.005);
        const s = hits * 2 + (nr ? 4 : 0) + (diff < 0.005 ? (hits || nr || einzig ? 3 : 1) : diff < 0.1 ? 2 : diff < 0.35 ? 1 : -9) + (p.pers.some(w => txt.includes(' ' + w)) ? 0.5 : 0) + (lebt ? 0.6 : 0) - diff;
        if (s > bs) { bs = s; best = p; }
      });
      if (best && bs >= 3) best.tx.push(x); else frei.push(x);
    });
    const tage = (new Date(bis) - new Date(von)) / 864e5, zeilen = [];
    P.forEach(p => {
      const it = p.it, soll = Number(it.betrag) || 0, pj = Number(it.proJahr) || 12, t = p.tx.sort((a, b) => a.d < b.d ? -1 : 1), l = t[t.length - 1], ist = l ? Math.abs(l.b) : null;
      const pausch = p.c === 'abos';
      if (l && !lebtAm(it, l.d)) { if (it.bis ? l.d > tagPlus(it.bis, 6) : l.d >= tagPlus(bis, -35)) zeilen.push({ p, st: 0, txt: 'als beendet geführt, aber gebucht', ist, l }); return; }
      if (!lebtAm(it, bis)) return;
      if (!l) { if (pj >= 12 && tage >= 32 && !(it.ab && it.ab > tagPlus(von, 5))) zeilen.push({ p, st: 1, txt: 'nicht gefunden' }); else zeilen.push({ p, st: 4, txt: pj < 12 ? 'im Zeitraum nicht gefunden' : 'Zeitraum zu kurz' }); return; }
      if (pj >= 12 && l.d < tagPlus(bis, -45)) { zeilen.push({ p, st: 1, txt: 'zuletzt am ' + fmtDateDe(l.d), ist, l }); return; }
      if (soll && Math.abs(ist - soll) > Math.max(0.02, soll * 0.005)) zeilen.push({ p, st: 2, txt: (ist > soll ? '+' : '−') + fmtEur(Math.abs(ist - soll)), ist, l });
      else zeilen.push({ p, st: 3, txt: 'stimmt', ist, l });
    });
    const gr = {};
    frei.forEach(x => { const k = zahler(x) + '|' + Math.sign(x.b); (gr[k] = gr[k] || { z: zahler(x), sg: Math.sign(x.b), n: x.n || x.z, tx: [] }).tx.push(x); });
    const gruppen = Object.values(gr).map(g => { const m = {}; g.tx.forEach(x => { m[x.d.slice(0, 7)] = 1; }); const bs = g.tx.map(x => Math.abs(x.b)).sort((a, b) => a - b); g.sum = bs.reduce((a, b) => a + b, 0); g.med = bs[Math.floor(bs.length / 2)]; g.wdh = Object.keys(m).length >= 2 && g.tx.length <= Object.keys(m).length + 1 && bs[bs.length - 1] - bs[0] <= g.med * 0.35; g.letzt = g.tx.map(x => x.d).sort().pop(); return g; });
    return { von, bis, tage, zeilen: zeilen.sort((a, b) => a.st - b.st), wdh: gruppen.filter(g => g.wdh).sort((a, b) => b.med - a.med), einmal: gruppen.filter(g => !g.wdh).sort((a, b) => b.sum - a.sum), P, ignoriert, ein: tx.filter(x => x.b > 0).reduce((s, x) => s + x.b, 0), aus: -tx.filter(x => x.b < 0).reduce((s, x) => s + x.b, 0), banken };
  }
  function renderAbgleich() {
    const el = $('x-abgleich'); if (!el || tippt(el)) return;
    let h = '<div class="x-card"><h3 class="x-h">Abgleich mit dem Konto</h3><p class="x-sub">Vergleicht die echten Buchungen mit dem, was in der App steht. Bei der ING am Laptop die Umsätze des Girokontos als CSV exportieren, am besten drei Monate. Das Extrakonto für Quartals- und Jahresausgaben und bunq gehen genauso, auch mehrere Dateien auf einmal. Die Umsätze werden nur hier im Browser ausgewertet und nicht gespeichert.</p><input type="file" id="p-csv" accept=".csv,text/csv" multiple class="p-in"></div>';
    if (umsaetze && umsaetze.length) {
      const r = abgleichen(), n = s => r.zeilen.filter(z => z.st === s).length, mon = Math.max(1, r.tage / 30.4), k = CF.kpis().c;
      const opt = '<option value="">zuordnen …</option>' + SAMML.map(([c, sg, kf, art]) => { const l = r.P.filter(p => p.c === c && p.it.aktiv); return l.length ? '<optgroup label="' + art + '">' + l.map(p => '<option value="' + esc(p.key) + '">' + esc(p.name) + '</option>').join('') + '</optgroup>' : ''; }).join('');
      const karte = (t, v, d) => '<div class="x-kpi"><div class="x-eyebrow">' + t + '</div><div class="v">' + v + '</div><div class="d">' + d + '</div></div>';
      const net = (r.ein - r.aus) / mon;
      h += '<div class="x-card"><p class="x-sub">' + esc(dateien.join(', ')) + ' · ' + umsaetze.length + ' Buchungen vom ' + fmtDateDe(r.von) + ' bis ' + fmtDateDe(r.bis) + '</p><div class="x-grid">' + karte('Zu prüfen', String(n(0) + n(1) + n(2)), n(3) + ' Einträge stimmen') +
        (r.tage >= 25 ? karte('Tatsächlich übrig', (net >= 0 ? '+' : '−') + eur0(Math.abs(net)), 'pro Monat im Schnitt') + karte('Laut Plan übrig', (k.saldo >= 0 ? '+' : '−') + eur0(Math.abs(k.saldo)), 'pro Monat') : '') + '</div>' + (r.tage >= 25 ? '<p class="x-sub" style="margin:0.7rem 0 0">„Tatsächlich“ ist, was in den hochgeladenen Konten im Monat mehr ein- als ausgegangen ist. Einmalige Käufe und Überweisungen auf eigene andere Konten zählen dabei mit.</p>' : '') + '</div>';
      const KL = ['rot', 'rot', 'gold', 'ok', ''];
      const zeile = z => '<tr><td>' + esc(z.p.name) + '<span class="x-cell-sub">' + z.p.art + ', ' + freqLabel(z.p.it.proJahr) + '</span></td><td class="num">' + fmtEur(Number(z.p.it.betrag) || 0) + '</td><td class="num">' + (z.ist == null ? '–' : fmtEur(z.ist)) + '</td><td><span class="p-st ' + KL[z.st] + '">' + esc(z.txt) + '</span>' + (z.l ? '<span class="x-cell-sub">' + fmtDateDe(z.l.d) + ' · ' + esc((z.l.n || z.l.z).slice(0, 40)) + '</span>' : '') + '</td><td>' + (z.st === 2 ? '<button type="button" class="x-btn p-edit" data-p-nimm="' + esc(z.p.key) + '" data-b="' + z.ist + '">Neuen Betrag übernehmen</button>' : '') + '</td></tr>';
      const tab = l => '<div class="x-scroll"><table class="x-table"><thead><tr><th>Eintrag</th><th class="num">App</th><th class="num">Konto</th><th>Ergebnis</th><th></th></tr></thead><tbody>' + l.map(zeile).join('') + '</tbody></table></div>';
      const pr = r.zeilen.filter(z => z.st < 3), rest = r.zeilen.filter(z => z.st >= 3);
      h += '<div class="x-card"><h3 class="x-h">Zu prüfen</h3>' + (pr.length ? tab(pr) : '<p class="x-sub" style="margin:0">Alles, was monatlich abgehen soll, ist mit dem richtigen Betrag gebucht.</p>') + (rest.length ? '<details class="p-det"><summary>Stimmt oder nicht prüfbar (' + rest.length + ')</summary>' + tab(rest) + '</details>' : '') + '</div>';
      const gz = g => '<tr><td>' + esc(g.n.slice(0, 60)) + '<span class="x-cell-sub">' + esc((g.tx[0].z || '').slice(0, 70)) + '</span></td><td class="num">' + (g.sg < 0 ? '−' : '+') + fmtEur(g.med) + (g.tx.length > 1 ? '<span class="x-cell-sub">' + g.tx.length + '× · zuletzt ' + fmtDateDe(g.letzt) + '</span>' : '<span class="x-cell-sub">' + fmtDateDe(g.letzt) + '</span>') + '</td><td><div class="p-akt p-edit" data-z="' + esc(g.z) + '" data-sg="' + g.sg + '" data-b="' + g.med + '" data-n="' + esc(g.n.slice(0, 60)) + '"><select class="p-in" data-p-zu="1">' + opt + '</select><button type="button" class="x-btn" data-p-neu="1">Neu anlegen</button><button type="button" class="x-btn" data-p-weg="1">Ignorieren</button></div></td></tr>';
      const gt = l => '<div class="x-scroll"><table class="x-table"><thead><tr><th>Buchung</th><th class="num">Betrag</th><th></th></tr></thead><tbody>' + l.map(gz).join('') + '</tbody></table></div>';
      h += '<div class="x-card"><h3 class="x-h">Nicht in der App</h3><p class="x-sub">Oben, was regelmäßig wiederkommt. Das sind die Kandidaten für vergessene Verträge und Abos. Eine Zuordnung merkt sich die App fürs nächste Mal.</p>' + (r.wdh.length ? gt(r.wdh) : '<p class="x-sub">Keine unbekannten regelmäßigen Buchungen.</p>') + (r.einmal.length ? '<details class="p-det"><summary>Einmalige und unregelmäßige Buchungen (' + r.einmal.length + ')</summary>' + gt(r.einmal.slice(0, 80)) + '</details>' : '') + (regeln().length ? '<p class="x-sub p-edit" style="margin:0.9rem 0 0">' + regeln().length + ' gemerkte Zuordnungen' + (r.ignoriert ? ', ' + r.ignoriert + ' Buchungen ignoriert' : '') + '. <button type="button" class="x-btn" data-p-vergiss="1">Alle vergessen</button></p>' : '') + '</div>';
    }
    el.innerHTML = h;
  }
  async function dateienLesen(files) {
    const alle = [], namen = [], schon = new Set(), falsch = [];
    for (const f of files) {
      const buf = await f.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('windows-1252').decode(buf); }
      if (schon.has(t)) continue; schon.add(t);
      const r = lesen(t, f.name); if (r && r.tx.length) { alle.push(...r.tx); namen.push(f.name); } else falsch.push(f.name);
    }
    if (falsch.length) showToast('Keine Umsätze gefunden in: ' + falsch.join(', '));
    if (!alle.length) return;
    umsaetze = alle; dateien = namen; blur();
    const r = abgleichen(); A().letzter = { am: ymd(new Date()), von: r.von, bis: r.bis }; commit();
  }

  // ───────── Hochrechnung bis zur Rente ─────────
  const AF = [['ziel', 'Beginn Ruhestand (Monat)', 'month'], ['rendite', 'Rendite Depots, % im Jahr'], ['inflation', 'Inflation, % im Jahr'], ['cashZins', 'Zins auf Cash, % im Jahr'], ['policeZins', 'Zuwachs Policen und Bausparer, %'], ['policeRate', 'Beitrag Policen, € im Monat'], ['freiAnteil', 'Freie Kreditraten weiter anlegen, %'], ['jahre', 'Vermögen soll reichen für, Jahre'], ['entnahmeZins', 'Rendite im Ruhestand über Inflation, %'], ['bedarf', 'Bedarf im Monat, heutige €'], ['rente1', 'Gesetzliche Rente Martin, €'], ['rente1Ab', 'Rente Martin ab', 'month'], ['bav1', 'Betriebsrenten Martin, € laut Mitteilung'], ['rente2', 'Gesetzliche Rente Maria, €'], ['rente2Ab', 'Rente Maria ab', 'month'], ['bav2', 'Betriebsrenten Maria, € laut Mitteilung'], ['abzug', 'Abzug Steuer und Kasse auf Renten, %']];
  const APAR = { ziel: '2049-01', rendite: 5, inflation: 2, cashZins: 1.5, policeZins: 2, policeRate: 0, freiAnteil: 100, jahre: 30, entnahmeZins: 1.5, bedarf: 0, rente1: 0, rente1Ab: '2049-01', rente2: 0, rente2Ab: '2054-01', bav1: 0, bav2: 0, abzug: 20 };
  const istCash = k => k.typ === 'Cash' || /\bcash\b/i.test(k.name);
  function rechne(P, rend) {
    const t0 = mIdx(ym(new Date())), t1 = mIdx(P.ziel), topf = { d: 0, c: 0, p: 0 }, rate = { d: 0, c: 0, p: Number(P.policeRate) || 0 };
    CF.konten().forEach(k => { if (k.kr || CF.istKind(CF.inh(k)) || !/^(Depot|Cash|Police|Bausparer)$/.test(k.typ)) return; const l = CF.letzter(k), x = istCash(k) ? 'c' : k.typ === 'Depot' ? 'd' : 'p'; topf[x] += l ? l.wert : 0; rate[x] += CF.rateOf(k); });
    const kr = state.kredit, KP = kr && kr.params, mod = window.__krModel; let rest = null, eK = 1e9, eG = 1e9, eM = 1e9, k0 = 0;
    if (KP && mod && kr.staende && kr.staende.length) { rest = mod.sim(KP, kr.staende, { r: rend / 100, extra: 0, baus: false }); eK = rest.eK; eG = rest.eG; eM = Math.max(eK, eG); const l = kr.staende[kr.staende.length - 1]; k0 = l.cash + l.tr + l.ing; }
    const m = z => Math.pow(1 + z / 100, 1 / 12), md = m(rend), mc = m(P.cashZins), mp = m(P.policeZins), mi = m(P.inflation), fa = P.freiAnteil / 100, aus = P.auszahlungen || [];
    const pts = [{ x: t0, y: topf.d + topf.c + topf.p + k0 }];
    for (let t = t0 + 1; t <= t1; t++) {
      topf.d = topf.d * md + rate.d; topf.c = topf.c * mc + rate.c; topf.p = topf.p * mp + rate.p;
      if (rest) { if (t === eM) topf.d += rest.ueber; if (t > eK) topf.d += fa * KP.kleinRate; if (t > eG) topf.d += fa * KP.grossRate; if (t > eM) topf.d += fa * (KP.ingSparplan || 0); }
      aus.forEach(a => { if (/^\d{4}-\d{2}$/.test(a.monat) && mIdx(a.monat) === t) topf.d += Number(a.betrag) || 0; });
      const krStand = rest && t < eM ? rest.net[Math.min(rest.net.length - 1, Math.max(0, t - rest.b0))] : 0;
      if (t % 12 === 11 || t === t1) pts.push({ x: t, y: (topf.d + topf.c + topf.p + krStand) / Math.pow(mi, t - t0) });
    }
    const W = pts[pts.length - 1].y, i = P.entnahmeZins / 1200, n = P.jahre * 12, monat = i ? W * i / (1 - Math.pow(1 + i, -n)) : W / n;
    return { pts, W, monat, rest };
  }
  function renderAusblick() {
    const el = $('x-ausblick'); if (!el || tippt(el)) return;
    const P = Object.assign({}, APAR, (state.ausblick && state.ausblick.params) || {});
    let h = '';
    if (mIdx(P.ziel) > mIdx(ym(new Date()))) {
      const S = [P.rendite - 2, P.rendite, P.rendite + 2].map(r => Object.assign(rechne(P, r), { r })), b = S[1], net = x => (Number(x) || 0) * (1 - P.abzug / 100), heute = (x, ab) => (Number(x) || 0) / Math.pow(1 + P.inflation / 100, Math.max(0, mIdx(ab) - mIdx(ym(new Date()))) / 12), b1 = heute(P.bav1, P.rente1Ab), b2 = heute(P.bav2, P.rente2Ab), r1 = net(P.rente1) + net(b1), r2 = net(P.rente2) + net(b2), beide = P.rente1Ab > P.rente2Ab ? P.rente1Ab : P.rente2Ab, erst = P.rente1Ab < P.rente2Ab ? r1 : r2, pz = x => String(x).replace('.', ',') + ' %';
      const kpi = (t, v, d) => '<div class="x-kpi"><div class="x-eyebrow">' + t + '</div><div class="v">' + v + '</div><div class="d">' + d + '</div></div>', delta = v => P.bedarf ? (v >= P.bedarf ? '<span class="x-up">' + eur0(v - P.bedarf) + ' mehr als der Bedarf</span>' : '<span class="x-down">' + eur0(P.bedarf - v) + ' weniger als der Bedarf</span>') : '';
      h = '<div class="x-card"><h3 class="x-h">Reicht es für die Rente?</h3><p class="x-sub">Alle Beträge in heutiger Kaufkraft, nur das Geld der Eltern, bei ' + pz(P.rendite) + ' Rendite auf die Depots.</p><div class="x-grid">' + kpi('Vermögen im ' + mmY(P.ziel), eur0(b.W), 'reicht ' + P.jahre + ' Jahre für ' + eur0(b.monat) + ' im Monat') + kpi('Einkommen ab ' + mmY(P.ziel), eur0(b.monat + erst), 'mit einer Rente, ohne Gehalt' + (P.bedarf ? ' · ' + delta(b.monat + erst) : '')) + kpi('Sobald beide Rente beziehen', eur0(b.monat + r1 + r2), 'ab ' + mmY(beide) + (P.bedarf ? ' · ' + delta(b.monat + r1 + r2) : '')) + '</div></div>' +
        '<div class="x-card"><h3 class="x-h">Vermögen bis zum Ruhestand</h3><p class="x-sub">In heutiger Kaufkraft, bei drei Renditen</p>' + linie([{ name: pz(P.rendite + 2) + ' Rendite', farbe: FARBE.grau, pts: S[2].pts, label: pz(P.rendite + 2) }, { name: pz(P.rendite) + ' Rendite', farbe: FARBE.wert, pts: S[1].pts, label: pz(P.rendite) }, { name: pz(P.rendite - 2) + ' Rendite', farbe: FARBE.grau, pts: S[0].pts, label: pz(P.rendite - 2) }], { w: 760, h: 280, r: 48, jahre: true, null0: true, titel: 'Vermögen bis zum Ruhestand' }) +
        '<div class="x-scroll"><table class="x-table"><thead><tr><th>Rendite</th><th class="num">Vermögen im ' + mmY(P.ziel) + '</th><th class="num">Daraus im Monat</th><th class="num">Mit beiden Renten</th></tr></thead><tbody>' + S.map(s => '<tr><td>' + pz(s.r) + '</td><td class="num">' + eur0(s.W) + '</td><td class="num">' + eur0(s.monat) + '</td><td class="num">' + eur0(s.monat + r1 + r2) + '</td></tr>').join('') + '</tbody></table></div></div>';
      const aus = P.auszahlungen || [];
      h += '<div class="x-card"><h3 class="x-h">Was drinsteckt</h3><ul class="x-help" style="margin:0.3rem 0 0 1.2rem"><li>Alle Depots, Policen, Cash-Konten und der Bausparer der Eltern mit den Sparraten aus dem Tab Guthaben. Girokonto und bunq-Konten bleiben außen vor.</li>' + (b.rest ? '<li>Der Topf der Kreditablösung zahlt erst die beiden Hauskredite ab. Danach ' + (b.rest.ueber >= 0 ? 'bleiben ' + eur0(b.rest.ueber) + ' übrig' : 'fehlen ' + eur0(-b.rest.ueber)) + ' und die frei gewordenen Raten fließen zu ' + pz(P.freiAnteil) + ' ins Depot.</li>' : '') + (aus.length ? '<li>Auszahlungen: ' + aus.map(a => esc(a.name) + ' ' + eur0(a.betrag) + ' im ' + mmY(a.monat) + (mIdx(a.monat) > mIdx(P.ziel) ? ' (nach Rentenbeginn, nicht eingerechnet)' : '')).join(', ') + '.</li>' : '') + '' + (b1 + b2 > 0 ? '<li>Betriebsrenten: Martin ' + eur0(P.bav1) + ', Maria ' + eur0(P.bav2) + ' im Monat laut Mitteilung. In heutiger Kaufkraft sind das ' + eur0(b1) + ' und ' + eur0(b2) + ', vor Abzügen.</li>' : '') + '<li>Nicht drin: vermietete Immobilie, eigenes Haus, Mitarbeiteroptionen, Gehaltserhöhungen und die Steuer auf Kursgewinne.</li>' + (P.hinweis ? '<li>' + esc(P.hinweis) + '</li>' : '') + '</ul></div>';
    }
    h += '<div class="x-card p-edit"><h3 class="x-h">Annahmen</h3><p class="x-sub">Die gesetzlichen Renten stehen in der jährlichen Renteninformation: der Betrag „ohne Rentenanpassungen“. Die Rechnung nimmt an, dass sie mit der Inflation steigen. Betriebsrenten trägst du so ein, wie sie in der Mitteilung stehen; die App rechnet sie selbst auf heutige Kaufkraft um.</p><form id="p-aform"><div class="p-felder">' + AF.map(f => '<label>' + f[1] + '<input class="p-in" name="' + f[0] + '" ' + (f[2] ? 'type="month"' : 'inputmode="decimal"') + ' value="' + esc(f[2] ? P[f[0]] : String(P[f[0]]).replace('.', ',')) + '"></label>').join('') + '</div><button class="x-btn dark" type="submit">Neu rechnen</button></form></div>';
    el.innerHTML = h;
  }
  function saveAusblick(f) {
    const neu = {};
    for (const [k, l, t] of AF) { const v = f.elements[k].value; if (t) { if (!/^\d{4}-\d{2}$/.test(v)) { showToast('Bitte einen Monat eintragen: ' + l); return; } neu[k] = v; } else { const n = numDe(v); if (n === null || isNaN(n)) { showToast('Bitte eine Zahl eintragen: ' + l); return; } neu[k] = n; } }
    if (!(neu.jahre > 0) || neu.rendite <= -90) { showToast('Bitte die Jahre und die Rendite prüfen'); return; }
    pushHistory(); if (!state.ausblick) state.ausblick = {}; state.ausblick.params = Object.assign({}, state.ausblick.params, neu); blur(); commit(); showToast('Neu gerechnet');
  }

  // ───────── Notfall-Blatt ─────────
  let nfEdit = false;
  // Links in Notfall-Texten: [Text](Adresse), nur Webseiten und die Notizen-App
  const mitLinks = t => esc(t).replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+|mobilenotes:\/\/[^\s)]*)\)/g, (m, a, u) => '<a href="' + u + '"' + (u[0] === 'h' ? ' target="_blank" rel="noopener"' : '') + ' style="color:var(--accent);text-decoration:underline">' + a + '</a>');
  const NF0 = { schritte: ['Arzt rufen, Totenschein ausstellen lassen, Bestatter beauftragen. Mehrere Sterbeurkunden bestellen.', 'Risiko-Lebensversicherungen sofort melden, die Nummern stehen unten.', 'Arbeitgeber und Krankenkasse informieren.', 'Banken informieren. Gemeinschaftskonten laufen in der Regel weiter, Einzelkonten werden gesperrt.', 'Witwen- oder Witwerrente und Waisenrente bei der Deutschen Rentenversicherung beantragen.'], kontakte: [], hinweise: [] };
  // Gevestete Optionen: linear je Kalendermonat ab Ausgabe, vor Ablauf des Cliffs nichts. Zählt volle Monate bis zum letzten Monatsende.
  function vesting(o, jm) {
    const n = Number(o.anzahl) || 0, dauer = Number(o.monate) || 0; if (!o.start || !dauer) return null;
    const m = mIdx(jm) - mIdx(o.start) + 1; return m < (Number(o.cliff) || 0) ? 0 : n * Math.min(Math.max(m, 0), dauer) / dauer;
  }
  function optionenKarte(tab, karte) {
    const L = (state.notfall && state.notfall.optionen) || []; if (!L.length) return '';
    const h = new Date(), ende = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate() === h.getDate(), jm = ym(new Date(h.getFullYear(), h.getMonth() - (ende ? 0 : 1), 1)), plus = (a, k) => { const i = mIdx(a) + k; return Math.floor(i / 12) + '-' + String(i % 12 + 1).padStart(2, '0'); };
    const r0 = x => Math.round(x).toLocaleString('de-DE'), z = [], leute = [...new Set(L.map(o => o.person))];
    leute.forEach(p => { const e = L.filter(o => o.person === p), sum = f => e.reduce((a, o) => a + (f(o) || 0), 0), ges = sum(o => Number(o.anzahl)), jetzt = sum(o => vesting(o, jm));
      z.push(['<strong>' + esc(p) + '</strong>', '<strong>' + r0(ges) + '</strong>', '<strong>' + r0(jetzt) + '</strong>', r0(sum(o => vesting(o, plus(jm, 12)))), '']);
      e.forEach(o => { const v = vesting(o, jm); z.push([o.start ? 'ab ' + mmY(o.start) : 'Vertrag fehlt', r0(o.anzahl), v == null ? 'offen' : r0(v), v == null ? 'offen' : r0(vesting(o, plus(jm, 12))), !o.start ? '' : '<span style="white-space:nowrap">' + (v >= o.anzahl ? 'voll' : 'voll Ende ' + mmY(plus(o.start, o.monate - 1)) + (v === 0 ? ', erste Ende ' + mmY(plus(o.start, o.cliff - 1)) : '')) + '</span>']); }); });
    return karte('Mitarbeiteroptionen', tab(['Wer / Vertrag', '>Optionen', '>Gevestet', '>In 12 Monaten', 'Stand'], z), 'Gevestet zum Ende ' + mmY(jm) + ', rechnet sich jeden Monat selbst weiter. Elternzeit, längere Krankheit oder Teilzeit verschieben das Vesting und sind nicht berücksichtigt.');
  }
  function renderNotfall() {
    const el = $('x-notfall'); if (!el || tippt(el)) return;
    const N = Object.assign({}, NF0, state.notfall || {});
    if (nfEdit) {
      const ta = (n, l, v, p) => '<label style="display:block;font-size:0.86rem;font-weight:600;margin-top:0.9rem">' + l + '<textarea class="p-in" style="font-weight:400;margin-top:0.3rem" name="' + n + '" placeholder="' + p + '">' + esc(v) + '</textarea></label>';
      el.innerHTML = '<div class="x-card"><h3 class="x-h">Notfall-Blatt bearbeiten</h3><p class="x-sub">Eine Zeile je Punkt. Bitte keine Passwörter oder PINs eintragen. Konten, Verträge und Beträge kommen automatisch aus der App. Links unter „Gut zu wissen“ schreibst du so: [Text](https://…)</p><form id="p-nform">' + ta('schritte', 'Erste Schritte', N.schritte.join('\n'), '') + ta('kontakte', 'Ansprechpartner: Aufgabe; Name; Telefon; E-Mail', N.kontakte.map(k => [k.rolle, k.name, k.tel, k.mail].map(x => x || '').join('; ')).join('\n'), 'Versicherungen; Max Muster; 0351 …; max@…') + ta('hinweise', 'Gut zu wissen', N.hinweise.join('\n'), '') + '<div style="display:flex;gap:0.6rem;margin-top:0.9rem"><button class="x-btn dark" type="submit">Speichern</button><button class="x-btn" type="button" data-p-nfedit="0">Abbrechen</button></div></form></div>';
      return;
    }
    const V = (state.versicherungen || []).filter(gilt), leben = V.filter(v => /leben/i.test(v.bezeichnung)), tab = (kopf, z) => '<div class="x-scroll"><table class="x-table"><thead><tr>' + kopf.map(k => '<th' + (k[0] === '>' ? ' class="num"' : '') + '>' + k.replace('>', '') + '</th>').join('') + '</tr></thead><tbody>' + z.map(r => '<tr>' + r.map((c, i) => '<td' + (kopf[i][0] === '>' ? ' class="num"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    const link = v => /^https:\/\//.test(v.unterlagen || '') ? '<a href="' + esc(v.unterlagen) + '" target="_blank" rel="noopener" style="color:var(--accent);text-decoration:underline">' + esc(v.bezeichnung) + '</a>' : esc(v.bezeichnung);
    const karte = (t, b, s) => '<div class="x-card p-nf"><h3 class="x-h">' + t + '</h3>' + (s ? '<p class="x-sub">' + s + '</p>' : '') + b + '</div>', kred = state.positionen.filter(p => gilt(p) && p.kategorie === 'Kredit' && !p.zielkonto), KP = state.kredit && state.kredit.params;
    const kurz = t => { t = String(t || '').trim(); return t.length > 150 ? t.slice(0, 150).replace(/\s\S*$/, '') + ' …' : t; };
    el.innerHTML = '<div class="x-card p-nf"><div style="display:flex;flex-wrap:wrap;gap:0.6rem;justify-content:space-between;align-items:flex-start"><div><h3 class="x-h">Im Notfall</h3><p class="x-sub" style="margin:0">Stand ' + new Date().toLocaleDateString('de-DE') + '. Konten, Verträge und Beträge kommen direkt aus der App.</p></div><div class="p-noprint" style="display:flex;gap:0.5rem"><button type="button" class="x-btn dark" data-p-druck="1">Drucken</button><button type="button" class="x-btn p-edit" data-p-nfedit="1">Bearbeiten</button></div></div></div>' +
      karte('Erste Schritte', '<ol>' + N.schritte.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>') +
      (N.kontakte.length ? karte('Ansprechpartner', tab(['Aufgabe', 'Name', 'Telefon', 'E-Mail'], N.kontakte.map(k => [esc(k.rolle), '<strong>' + esc(k.name) + '</strong>', esc(k.tel || '–'), esc(k.mail || '–')]))) : '') +
      (leben.length ? karte('Zahlen im Todesfall', tab(['Versichert ist', 'Gesellschaft', 'Vertrag', 'Nummer', 'Auszahlung an'], leben.slice().sort((a, b) => (a.vp || '') < (b.vp || '') ? 1 : -1).map(v => ['<strong>' + esc(v.vp) + '</strong>', esc(v.versicherer), link(v), esc(v.vertragsnummer), esc(v.vn)])), 'Diese Verträge zuerst melden. „Auszahlung an“ nennt den Versicherungsnehmer; ein abweichend eingetragenes Bezugsrecht steht im Vertrag.') : '') +
      (N.hinweise.length ? karte('Gut zu wissen', '<ul>' + N.hinweise.map(s => '<li>' + mitLinks(s) + '</li>').join('') + '</ul>') : '') +
      optionenKarte(tab, karte) +
      karte('Konten und Depots', tab(['Konto', 'Gehört zu', 'Zweck', '>Letzter Stand', 'Monat'], CF.konten().map(k => { const l = CF.letzter(k); return [esc(k.name), esc(CF.inh(k)), esc(CF.zweckOf(k) || k.typ), l ? fmtEur(l.wert) : '–', l ? mmY(l.monat) : '–']; }).concat((CF.G().ohneStand || []).map(k => [esc(k.name), esc(k.inhaber || 'Eltern'), esc(k.zweck || ''), 'siehe Bank-App', '–'])))) +
      (kred.length ? karte('Kredite', tab(['Kredit', '>Rate im Monat', 'Hinweis'], kred.map(p => [esc(p.bezeichnung), fmtEur(monatlich(p)), esc(kurz(p.kommentar))])), KP ? 'Beide Hauskredite zusammen: rund ' + eur0((Number(KP.kleinSaldo) || 0) + (Number(KP.grossSaldo) || 0)) + ' Restschuld laut Kreditablösung. Die Zinsbindung endet ' + mmY(KP.kleinEnde) + ' und ' + mmY(KP.grossEnde) + '.' : '') : '') +
      karte('Alle Versicherungen', tab(['Gesellschaft', 'Vertrag', 'Nummer', 'Versichert', '>Beitrag'], V.map(v => [esc(v.versicherer), link(v), esc(v.vertragsnummer), esc(v.vp), fmtEur(Number(v.betrag) || 0) + ' ' + freqLabel(v.proJahr)]))) +
      karte('Was jeden Monat läuft', tab(['Posten', 'Konto', '>Im Monat'], state.einnahmen.filter(gilt).map(e => [esc(e.bezeichnung) + ' (Einnahme)', esc(e.zielkonto), '+' + fmtEur(monatlich(e))]).concat(state.positionen.filter(p => gilt(p) && p.kategorie !== 'Kredit').map(p => [esc(p.bezeichnung), esc(p.quellkonto) + (p.zielkonto ? ' → ' + esc(p.zielkonto) : ''), '−' + fmtEur(monatlich(p))]))));
  }

  // ───────── Bedienung ─────────
  document.body.addEventListener('click', e => {
    const t = e.target.closest ? e.target.closest('button') : null; if (!t) return; const d = t.dataset;
    if (d.pDruck) { document.body.classList.add('p-druck'); const auf = () => { document.body.classList.remove('p-druck'); window.removeEventListener('afterprint', auf); }; window.addEventListener('afterprint', auf); window.print(); return; }
    if (d.pNfedit) { nfEdit = d.pNfedit === '1'; blur(); renderNotfall(); return; }
    if (d.pNimm) { const [c, id] = d.pNimm.split(/:(.*)/), it = state[c].find(x => x.id === id); if (!it) return; pushHistory(); it.betrag = Number(d.b); blur(); commit(); showToast('Betrag übernommen'); return; }
    if (d.pVergiss) { pushHistory(); A().regeln = []; blur(); commit(); return; }
    const a = t.closest('.p-akt'); if (!a) return;
    if (d.pWeg) { pushHistory(); A().regeln.push({ z: a.dataset.z, sg: Number(a.dataset.sg), ziel: 'weg' }); blur(); commit(); return; }
    if (d.pNeu) { openModal(a.dataset.sg === '1' ? 'einnahme' : 'position'); const s = (n, v) => { const f = document.querySelector('#modal-body [name="' + n + '"]'); if (f) f.value = v; }; s('bezeichnung', a.dataset.n); s('betrag', a.dataset.b); }
  });
  document.body.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'p-csv') { dateienLesen(Array.from(t.files)).catch(err => showToast('Datei nicht lesbar: ' + err.message)); return; }
    if (t.dataset && t.dataset.pZu && t.value) { const a = t.closest('.p-akt'); pushHistory(); A().regeln.push({ z: a.dataset.z, sg: Number(a.dataset.sg), b: Number(a.dataset.b), ziel: t.value }); blur(); commit(); }
  });
  document.body.addEventListener('submit', e => {
    if (e.target.id === 'p-hform') { e.preventDefault(); nachtragen(e.target); }
    if (e.target.id === 'p-aform') { e.preventDefault(); saveAusblick(e.target); }
    if (e.target.id === 'p-nform') { e.preventDefault(); const z = n => e.target.elements[n].value.split('\n').map(x => x.trim()).filter(Boolean); pushHistory(); state.notfall = Object.assign({}, state.notfall, { schritte: z('schritte'), hinweise: z('hinweise'), kontakte: z('kontakte').map(l => { const p = l.split(';').map(x => x.trim()); return { rolle: p[0], name: p[1] || '', tel: p[2] || '', mail: p[3] || '' }; }) }); nfEdit = false; blur(); commit(); showToast('Gespeichert'); }
  });

  window.PLUS = { graphen, lesen, setUmsaetze: (t, n) => { umsaetze = t; dateien = n || []; }, abgleichen, rechne };
  function alles() { Object.keys(charts).forEach(k => delete charts[k]); [graphen, renderAbgleich, renderAusblick, renderNotfall].forEach(f => { try { f(); } catch (err) { console.warn('plus render:', err); } }); }
  const vorher = window.render;
  window.render = function () { const r = vorher.apply(this, arguments); alles(); return r; };
  alles();
})();

// Suchfelder: ✕-Knopf zum schnellen Zurücksetzen (auch Esc), in allen Tabs mit Suche.
(function () {
  'use strict';
  const st = document.createElement('style');
  st.textContent = `
.search-wrap { position: relative; display: inline-flex; align-items: center; }
.search-wrap .search-box { padding-right: 2.4rem; }
.search-box::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; display: none; }
.search-clear { position: absolute; right: 0.35rem; top: 50%; transform: translateY(-50%); width: 1.75rem; height: 1.75rem; border: 0; border-radius: 50%; background: var(--bg-subtle); color: var(--ink-muted); font: inherit; font-size: 1rem; line-height: 1; cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; }
.search-clear:hover { color: var(--ink); background: var(--line); }
.search-clear[hidden] { display: none; }
@media (max-width: 720px) { .search-wrap { display: flex; width: 100%; } }
`;
  document.head.appendChild(st);
  document.querySelectorAll('input.search-box').forEach(inp => {
    if (inp.closest('.search-wrap')) return;
    const wrap = document.createElement('span');
    wrap.className = 'search-wrap';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'search-clear'; btn.textContent = '✕';
    btn.title = 'Suche zurücksetzen'; btn.setAttribute('aria-label', 'Suche zurücksetzen');
    wrap.appendChild(btn);
    const sync = () => { btn.hidden = !inp.value; };
    const clear = () => { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); sync(); };
    btn.addEventListener('click', () => { clear(); inp.blur(); });
    inp.addEventListener('input', sync);
    inp.addEventListener('search', sync);
    inp.addEventListener('keydown', e => { if (e.key === 'Escape' && inp.value) { e.preventDefault(); clear(); } });
    document.addEventListener('click', e => { if (e.target.closest('.tab-btn, #bottom-nav, #nav-sheet')) setTimeout(sync, 0); });
    sync();
  });
})();

// Ausgaben & Sparen: Versicherungen als zwei Sammelzeilen am Ende der Liste (Schutz, Kapital).
// Reine Anzeige. Die Werte kommen live aus dem Tab Versicherungen und werden nur dort gepflegt.
(function () {
  'use strict';
  if (typeof renderPositionen !== 'function' || typeof state === 'undefined') return;
  const st = document.createElement('style');
  st.textContent = `
.data-table tbody tr.vs-divider td { padding: 0.6rem 1rem; background: var(--bg-subtle); border-top: 1px solid var(--line-strong); font-size: 0.72rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-muted); }
.data-table tbody tr.vs-divider .hint { font-weight: 400; letter-spacing: 0; text-transform: none; color: var(--ink-soft); margin-left: 0.6rem; }
.data-table tbody tr.vs-row { cursor: pointer; background: rgba(0,0,0,0.015); }
.data-table tbody tr.vs-row .vs-ico { display: inline-flex; width: 1.25rem; justify-content: center; color: var(--ink-soft); }
.data-table tbody tr.vs-row .vs-sub { font-size: 0.75rem; color: var(--ink-muted); margin-top: 0.15rem; white-space: normal; }
.data-table tbody tr.vs-row .cat-badge.cat-Versicherung { background: #efe9f6; color: #6a4f8a; }
.data-table tbody tr.vs-row .cat-badge.cat-Abo { background: #e8eef6; color: #4a6487; }
.data-table tbody tr.vs-row .vs-go { border: 1px solid var(--line-strong); background: transparent; border-radius: 999px; padding: 0.2rem 0.7rem; font: inherit; font-size: 0.75rem; color: var(--ink); cursor: pointer; white-space: nowrap; }
@media (max-width: 720px) {
  body.view-cards #table-positionen tbody tr.vs-divider { display: block; padding: 0; }
  body.view-cards #table-positionen tbody tr.vs-divider td { display: block; position: static; padding: 0.6rem 0.8rem; font-size: 0.7rem; }
}
`;
  document.head.appendChild(st);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = n => (typeof fmtEur === 'function' ? fmtEur(n) : n.toFixed(2) + ' €');
  function sichtbar() {
    const q = (typeof searchQueries !== 'undefined' && searchQueries.positionen || '').trim().toLowerCase();
    const f = (typeof tableState !== 'undefined' && tableState.positionen && tableState.positionen.filters) || {};
    const filterAktiv = Object.keys(f).some(k => f[k] !== '' && f[k] != null && !(k === 'kategorie' && f[k] === 'Versicherung'));
    if (filterAktiv) return false;
    return !q || 'versicherungen schutz kapital abos'.includes(q) || q.includes('versicher') || q.includes('abo');
  }
  function zeilen() {
    const vs = (state.versicherungen || []).map(v => ({ v, m: monatlich(v) })).filter(x => x.m > 0);
    const gruppen = [
      { titel: 'Versicherungen (Schutz)', text: 'Haftpflicht, Kranken-Zusatz, Risiko-Leben, BU und weitere', list: vs.filter(x => !x.v.kapitalbildend) },
      { titel: 'Versicherungen (Kapital)', text: 'Kapitalbildende Verträge, also Sparen über eine Versicherung', list: vs.filter(x => x.v.kapitalbildend) },
    ].filter(g => g.list.length);
    let sum = 0;
    const rows = gruppen.map(g => {
      const m = g.list.reduce((a, x) => a + x.m, 0); sum += m;
      const n = g.list.length;
      return '<tr class="vs-row" data-x-go="versicherungen" title="Zum Tab Versicherungen – dort werden die Verträge gepflegt">' +
        '<td class="col-checkbox"><span class="vs-ico" aria-hidden="true">🛡</span></td>' +
        '<td><div>' + esc(g.titel) + ' · ' + n + (n === 1 ? ' Vertrag' : ' Verträge') + '</div><div class="vs-sub">' + esc(g.text) + '. Summe aus dem Tab Versicherungen, nur dort ändern.</div></td>' +
        '<td><span class="cat-badge cat-Versicherung">Versicherung</span></td>' +
        '<td style="font-size: 0.85rem; color: var(--ink-muted);"><span style="color: var(--ink-soft); font-style: italic;">je Vertrag, siehe Tab</span></td>' +
        '<td class="col-num"></td>' +
        '<td>umgerechnet monatlich</td>' +
        '<td class="col-num"><strong>' + eur(m) + '</strong></td>' +
        '<td class="col-actions"><button type="button" class="vs-go" data-x-go="versicherungen">Zu Versicherungen →</button></td></tr>';
    }).join('');
    const kopf = '<tr class="vs-divider"><td colspan="8">Aus dem Tab Versicherungen<span class="hint">Nur zur Vollständigkeit. Verträge und Beiträge pflegst du im Tab Versicherungen.</span></td></tr>';
    // Abos, die direkt von einem Konto ohne Umbuchung abgehen (z. B. ING DiBa Giro). Abos über ein per Umbuchung
    // gefülltes Konto (z. B. bunq Lebenshaltungskonto) stecken schon in dieser Umbuchung und fehlen hier bewusst.
    const pK = typeof pauschalKonten === 'function' ? pauschalKonten() : new Set();
    const je = {};
    (state.abos || []).forEach(a => { const m = monatlich(a); if (m > 0 && !pK.has(a.quellkonto)) { const k = a.quellkonto || 'ohne Quellkonto'; (je[k] = je[k] || []).push(m); } });
    let aboHtml = '';
    Object.keys(je).forEach(k => {
      const m = je[k].reduce((a, b) => a + b, 0), n = je[k].length; sum += m;
      aboHtml += '<tr class="vs-row" data-x-go="abos" title="Zum Tab Abos – dort werden die Abos gepflegt">' +
        '<td class="col-checkbox"><span class="vs-ico" aria-hidden="true">↻</span></td>' +
        '<td><div>Abos vom ' + esc(k) + ' · ' + n + (n === 1 ? ' Abo' : ' Abos') + '</div><div class="vs-sub">Diese Abos gehen direkt von diesem Konto ab und sind in keiner Umbuchung enthalten. Summe aus dem Tab Abos, nur dort ändern.</div></td>' +
        '<td><span class="cat-badge cat-Abo">Abo</span></td>' +
        '<td style="font-size: 0.85rem; color: var(--ink-muted);">' + esc(k) + '</td>' +
        '<td class="col-num"></td>' +
        '<td>umgerechnet monatlich</td>' +
        '<td class="col-num"><strong>' + eur(m) + '</strong></td>' +
        '<td class="col-actions"><button type="button" class="vs-go" data-x-go="abos">Zu Abos →</button></td></tr>';
    });
    if (aboHtml) aboHtml = '<tr class="vs-divider"><td colspan="8">Aus dem Tab Abos<span class="hint">Nur die Abos, die nicht schon über eine Umbuchung auf ein anderes Konto bezahlt werden. Gepflegt werden sie im Tab Abos.</span></td></tr>' + aboHtml;
    return { html: (rows ? kopf + rows : '') + aboHtml, sum };
  }
  const orig = renderPositionen;
  const neu = function () {
    const r = orig.apply(this, arguments);
    try {
      if (!sichtbar()) return r;
      const tbody = document.querySelector('#table-positionen tbody'); if (!tbody) return r;
      const z = zeilen(); if (!z.html) return r;
      if (tbody.querySelector('td.empty-state')) tbody.innerHTML = '';
      tbody.insertAdjacentHTML('beforeend', z.html);
      const sumEl = document.getElementById('tf-sum-positionen');
      if (sumEl) {
        const basis = (window.CF && typeof CF.numDe === 'function') ? Number(CF.numDe(sumEl.textContent.replace(/\u00a0/g, ' '))) : NaN;
        const pos = Number.isFinite(basis) ? basis : 0;
        const ohneSuche = !(typeof searchQueries !== 'undefined' && (searchQueries.positionen || '').trim());
        const gesamt = ohneSuche && typeof compute === 'function' ? compute().sumA : pos + z.sum;
        sumEl.textContent = eur(gesamt) + ' inkl. Versicherungen und Abos';
        sumEl.title = 'inklusive Versicherungen und Abos vom Girokonto (' + eur(z.sum) + ')';
      }
    } catch (err) { console.warn('Versicherungs-Sammelzeilen:', err); }
    return r;
  };
  window.renderPositionen = neu;
  try { renderPositionen = neu; } catch (e) { /* globale Funktion schon über window ersetzt */ }
  neu();
})();

// Abos: Fußzeile in Klartext, aufgeteilt nach dem Konto, von dem das Abo abgeht.
// Konten, die jeden Monat per Umbuchung aus einer Position gefüllt werden (z. B. bunq Lebenshaltungskonto),
// stecken schon über diese Umbuchung in den Ausgaben. Abos direkt vom Girokonto zählen zusätzlich.
(function () {
  'use strict';
  if (typeof renderAbos !== 'function' || typeof state === 'undefined') return;
  const sum = document.getElementById('tf-sum-abos');
  const box = sum && sum.closest('.tf-summary');
  if (!box) return;
  const st = document.createElement('style');
  st.textContent = `
.tf-summary.tf-abos { display: flex; flex-direction: column; gap: 0.25rem; }
.tf-abos .tf-line { display: block; }
.tf-abos .tf-hint { color: var(--ink-soft); }
.tf-abos .tf-raw { display: none; }
`;
  document.head.appendChild(st);
  box.classList.add('tf-abos');
  const raw = document.createElement('span'); raw.className = 'tf-raw';
  while (box.firstChild) raw.appendChild(box.firstChild);
  box.appendChild(raw);
  const text = document.createElement('span'); text.className = 'tf-lines'; box.appendChild(text);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const zitat = l => l.map(x => '„' + esc(x) + '“').join(', ');
  function fuss() {
    const aktive = (state.abos || []).filter(a => a.aktiv);
    const gesamt = aktive.reduce((s, a) => s + monatlich(a), 0);
    const umbuchung = {};
    state.positionen.filter(p => gilt(p) && p.zielkonto).forEach(p => { (umbuchung[p.zielkonto] = umbuchung[p.zielkonto] || []).push(p.bezeichnung); });
    const je = {};
    aktive.forEach(a => { const k = a.quellkonto || 'ohne Quellkonto'; je[k] = (je[k] || 0) + monatlich(a); });
    const zeilen = ['<span class="tf-line"><span class="tf-count">' + aktive.length + '</span> Abos kosten zusammen <span class="tf-sum">' + fmtEur(gesamt) + '</span> im Monat.</span>'];
    Object.keys(je).sort((x, y) => je[y] - je[x]).forEach(k => {
      const u = umbuchung[k];
      zeilen.push('<span class="tf-line">Davon <span class="tf-sum">' + fmtEur(je[k]) + '</span> vom ' + esc(k) + ': <span class="tf-hint">' +
        (u ? 'Dieses Konto wird jeden Monat per Umbuchung gefüllt (' + zitat(u) + '). Die Umbuchung steht schon in den Ausgaben, diese Abos zählen deshalb nicht zusätzlich.'
           : 'Diese Abos zählen zusätzlich in die Ausgaben.') + '</span></span>');
    });
    text.innerHTML = zeilen.join('');
    // Etiketten an den einzelnen Abos: Folge statt Fachwort. Der Kontoname steht schon direkt darüber.
    document.querySelectorAll('#table-abos tbody tr[data-id]').forEach(tr => {
      const a = (state.abos || []).find(x => x.id === tr.dataset.id), b = tr.querySelector('.abo-badge');
      if (!a || !b) return;
      const u = umbuchung[a.quellkonto];
      b.textContent = u ? 'steckt in Umbuchung' : 'zählt zusätzlich';
      b.title = u ? 'Wird vom ' + (a.quellkonto || '') + ' bezahlt. Das Konto wird per Umbuchung gefüllt (' + u.join(', ') + '), die schon in den Ausgaben steht.'
                  : 'Geht direkt vom ' + (a.quellkonto || 'Konto') + ' ab und zählt zusätzlich in die Ausgaben.';
    });
  }
  document.querySelectorAll('select[data-filter-table="abos"][data-filter-col="zaehlt"] option').forEach(op => {
    if (op.value === 'extra') op.textContent = 'zählt zusätzlich';
    if (op.value === 'pauschale') op.textContent = 'steckt in Umbuchung';
  });
  const orig = renderAbos;
  const neu = function () { const r = orig.apply(this, arguments); try { fuss(); } catch (err) { console.warn('Abo-Fußzeile:', err); } return r; };
  window.renderAbos = neu;
  try { renderAbos = neu; } catch (e) { /* schon über window ersetzt */ }
  neu();
})();
