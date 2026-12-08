{
const D = __DATA__;
const C = D.content;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const IN = n => Math.round(n).toLocaleString('en-IN');
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const lbl = m => MON[+m.slice(5,7)-1] + ' ' + m.slice(0,4);
const mi = m => (+m.slice(0,4))*12 + (+m.slice(5,7)) - 1;
const COL = {'IndiGo':'var(--s1)','Air India Group':'var(--s2)','Akasa Air':'var(--s3)','SpiceJet':'var(--s4)'};
const MAIN = Object.keys(COL);
const AIR = D.air;
const airRoute = (o, d) => AIR && AIR.routes.find(r => r.from === o && r.to === d);
const airDelta = (o, d, sc) => { const r = airRoute(o, d); return r && r[sc].km && r.open.km ? r[sc].km - r.open.km : 0; };
const tip = $('tip');
const showTip = (e, h) => { tip.innerHTML = h; tip.style.opacity = 1; const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8); tip.style.left = x + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px'; };
const hideTip = () => { tip.style.opacity = 0; };
$('chk').textContent = C.checked_on;
(() => { const A = D.audit; if (!A) return; const MN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const byY = {}; A.months.forEach(r => (byY[r[0].slice(0,4)] ||= []).push(r));
  $('cov').innerHTML = Object.entries(byY).map(([y, rs]) => `<div><div class="yr">${y}</div><div class="cells">${rs.map(r => `<i class="${r[1]==='full report'?'full':r[1]==='no data'?'none':'pax'}" data-m="${r[0]}"></i>`).join('')}</div></div>`).join('');
  const lookup = Object.fromEntries(A.months.map(r => [r[0], r]));
  $('cov').querySelectorAll('i').forEach(el => { const r = lookup[el.dataset.m], [y, m] = r[0].split('-');
    const h = `<b>${MN[+m-1]} ${y}</b><br>${r[1]==='full report' ? 'Own DGCA report' : r[1]==='no data' ? 'No report and no later copy' : 'No report; passengers recovered from ' + r[2].replace('.pdf','')}${r[4] ? `<br>Checks passed: ${r[3]} of ${r[4]}` : ''}`;
    el.addEventListener('mousemove', e => showTip(e, h)); el.addEventListener('mouseleave', () => tip.style.opacity = 0); });
  const n = k => A.months.filter(r => r[1] === k).length, ok = A.months.reduce((s, r) => s + r[3], 0), run = A.months.reduce((s, r) => s + r[4], 0);
  $('covSum').textContent = `${n('full report')} months have their own report, ${n('passengers only (from a later report)')} are partly filled in from later reports, and ${n('no data')} have no data. ${ok} of ${run} monthly checks pass. ${IN(A.meta.repeated_values)} numbers appear in more than one report, and DGCA changed ${A.meta.revisions} of them later. Hover over a square for details, or look up the data_audit table in "Check any number yourself".`;
})();


const ind = D.ind, g = D.grp;
const dec = ind.find(r => r.m === '2025-12-01');
const before = ind.filter(r => r.m <= '2025-09-01' && r.pc != null);
const avg = (rows, k) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
const nPc = avg(before, 'pc'), nCo = avg(before, 'co'), nCr = avg(before, 'cr'), nPd = avg(before, 'pd'), nCc = avg(before, 'cc');

// ---------- executive summary: KPI board + bottom line
const HH = D.hhi, hMax = HH.reduce((a, r) => r.hhi > a.hhi ? r : a, HH[0]);
const qA = D.opsfin.find(r => r.qe === '2024-12-31'), qB = D.opsfin.find(r => r.qe === '2025-12-31');
const profitChg = Math.round((qB.np / qA.np - 1) * 100);
const spcI = D.spc.filter(r => r.a === 'IndiGo' && r.k === 'on_time_pct');
const novI = spcI.find(r => r.m === '2025-11-01');
const kpis = [
  ['hot', 'Flights cancelled', 'Dec 2025', dec.pc, v => IN(v), `passengers had their flight cancelled, about ${(dec.pc / nPc).toFixed(0)} times a normal month`],
  ['', 'Early warning', 'Nov 2025', novI.v, v => v.toFixed(0) + '%', `of IndiGo flights on time, below its normal range (${novI.lo.toFixed(0)}–${novI.hi.toFixed(0)}%), a month before the collapse`],
  ['', 'Two big airlines', lbl(hMax.m), hMax.hhi, v => IN(v), `concentration score, the highest ever: the two biggest airline groups carry ${hMax.top2.toFixed(0)}% of passengers`],
  ['hot', 'Profit drop', 'Oct–Dec 2025', profitChg, v => (v > 0 ? '+' : '') + Math.round(v) + '%', `IndiGo's profit vs a year before: ₹${IN(qB.np)} crore, down from ₹${IN(qA.np)} crore`]
];
$('asof').textContent = `DATA THROUGH ${lbl(ind[ind.length - 1].m).toUpperCase()} · UPDATES EACH MONTH WHEN DGCA PUBLISHES A NEW REPORT`;
$('kpis').innerHTML = kpis.map(([c, t, w, v, f, l], i) => `<div class="kpi ${c}"><div class="tag">${esc(t)}<b>${esc(w)}</b></div><div class="n" data-i="${i}">${esc(f(v))}</div><div class="l">${esc(l)}</div></div>`).join('');
const back = g.find(r => r.a === 'IndiGo' && r.m === '2026-01-01'), rec = g.filter(r => r.a === 'IndiGo').reduce((a, r) => r.ms > a.ms ? r : a);
$('bottom').innerHTML = [
  ['The airline broke down. Passengers didn\'t walk away.', `People kept flying IndiGo. It won back its share of passengers by January (${back.ms.toFixed(1)}%) and reached a record ${rec.ms.toFixed(1)}% in ${lbl(rec.m)}.`],
  ['There was a warning sign a month early.', `A simple check, set up only with data from before the crisis, flagged IndiGo's on-time numbers in November 2025.`],
  ['Afterwards, the big got bigger.', `The concentration score hit ${IN(hMax.hhi)} in ${lbl(hMax.m)}, almost 3 times the level regulators call "highly concentrated". And running on time didn't protect profits: IndiGo lost money in 2026 even while its flights were on time.`]
].map(([b, s]) => `<li><div><b>${esc(b)}</b><span>${esc(s)}</span></div></li>`).join('');

$('sizeT').tBodies[0].innerHTML = [
  ['Share of flights cancelled', nCr.toFixed(2) + '%', dec.cr.toFixed(2) + '%', dec.cr / nCr],
  ['Passengers with a cancelled flight', IN(nPc), IN(dec.pc), dec.pc / nPc],
  ['Passengers delayed 2+ hours', IN(nPd), IN(dec.pd), dec.pd / nPd],
  ['Passenger complaints', IN(nCo), IN(dec.co), dec.co / nCo],
  ['Spent looking after these passengers (₹ lakh)', IN(nCc), IN(dec.cc), dec.cc / nCc]
].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td class="hl">${r[3].toFixed(0)}×</td></tr>`).join('');

const dumb = (el, rows, max, fmt, hl) => { el.innerHTML = rows.map(r => { const b = r.b / max * 100, a = r.a / max * 100;
  return `<div class="db ${r.name === hl ? 'me' : ''}"><div>${esc(r.name)}<small>${fmt(r.b)} → ${fmt(r.a)}</small></div><div class="t"><span class="ln" style="left:${Math.min(a, b)}%;width:${Math.abs(a - b)}%"></span><span class="dot b" style="left:${b}%"></span><span class="dot a" style="left:${a}%"></span></div><div class="x">${esc(r.x)}</div></div>`; }).join(''); };
dumb($('cancD'), D.canc.map(r => ({ name: r.reason, b: r.b, a: r.d, x: (r.d - r.b > 0 ? '+' : '') + Math.round(r.d - r.b) })), 70, v => v.toFixed(0) + '%');
dumb($('compD'), D.comp.map(r => ({ name: r.a, b: r.b, a: r.f, x: (r.f / r.b).toFixed(1) + '×' })), 3.3, v => v.toFixed(2), 'IndiGo');
$('reasT').tBodies[0].innerHTML = D.reasons.filter(r => r.a >= 1).map(r => `<tr><td>${esc(r.reason)}</td><td>${r.b.toFixed(0)}%</td><td>${r.d.toFixed(0)}%</td><td class="${r.reason === 'Baggage' ? 'hl' : ''}">${r.f.toFixed(0)}%</td><td>${r.a.toFixed(0)}%</td></tr>`).join('');

// ---------- airports
$('apR').innerHTML = D.airports.map(r => `<div class="row ${r.code === 'BOM' ? 'hot' : ''}"><span>${esc(r.city)}</span><span class="t"><b style="width:${r.otp}%"></b></span><span class="v">${r.otp.toFixed(1)}%</span></div>`).join('');

// ---------- board (all airlines)
const status = r => r.otp == null ? (r.cr > 5 ? ['bad', 'Avoid'] : ['na', 'No on-time data']) : (r.otp < 50 || r.cr > 5) ? ['bad', 'Avoid'] : (r.otp >= 85 && r.cr < 1) ? ['ok', 'Reliable'] : ['mid', 'Mixed'];
const f = (v, d, s = '') => v == null ? '–' : v.toFixed(d) + s;
$('boardT').tBodies[0].innerHTML = D.board.filter(r => r.ms > 0 || r.cr != null).map(r => { const st = status(r);
  return `<tr><td>${esc(r.a)}</td><td>${r.ms === 0 ? '&lt;0.05%' : f(r.ms, r.ms < 1 ? 2 : 1, '%')}</td><td>${f(r.otp, 1, '%')}</td><td class="${r.cr > 5 ? 'bad' : ''}">${f(r.cr, 2, '%')}</td><td class="${r.c10 > 10 ? 'bad' : ''}">${f(r.c10, 2)}</td><td>${f(r.lf, 0, '%')}</td><td><span class="st ${st[0]}">${st[1]}</span></td></tr>`; }).join('');
const brd = n => D.board.find(r => r.a === n) || {};
const ind6 = brd('IndiGo');
$('regStats').innerHTML = [
  [f(brd('Alliance Air').c10, 0), `complaints for every 10,000 Alliance Air passengers, about ${Math.round(brd('Alliance Air').c10 / ind6.c10)} times IndiGo's rate.`],
  [f(brd('Indiaone Air').cr, 1, '%'), 'of Indiaone Air flights were cancelled, and only about half its seats had people in them.'],
  [f(brd('Akasa Air').lf, 0, '%'), 'of seats filled on Akasa Air, the fullest planes of any airline, with almost no cancellations.']
].map(([n, t]) => `<div class="panel"><div class="big">${esc(n)}</div><p>${esc(t)}</p></div>`).join('');

// ---------- charts
const mount = (el, draw) => { el._draw = draw; if (!el._ro) { el._ro = new ResizeObserver(() => el._draw(el)); el._ro.observe(el); } else draw(el); };
const animIO = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const el = e.target; el.dataset.seen = '1'; animIO.unobserve(el);
  el.querySelectorAll('.pre').forEach(p => { p.getBoundingClientRect(); p.classList.add('go'); }); }), { rootMargin: '0px 0px -12% 0px' });
const animate = el => { if (el.dataset.seen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.querySelectorAll('path.ln').forEach(p => { const L = p.getTotalLength(); p.style.setProperty('--len', L); p.classList.add('pre'); });
  el.querySelectorAll('rect.bar').forEach((r, i) => { r.classList.add('pre'); r.style.transitionDelay = Math.min(i * 12, 500) + 'ms'; });
  animIO.observe(el); };
const ticksY = (lo, hi, n) => { const span = hi - lo, step = Math.pow(10, Math.floor(Math.log10(span / n))); const s = [1, 2, 2.5, 5, 10].map(k => k * step).find(k => span / k <= n) || step * 10;
  const out = []; let v = Math.floor(lo / s) * s; while (true) { out.push(+v.toFixed(6)); if (v >= hi - 1e-9) break; v += s; } return out; };
function chart(el, cfg) {
  mount(el, el => {
    const Wd = el.clientWidth, H = el.clientHeight, nar = Wd < 520;
    const m = { l: 42, r: nar ? 52 : (cfg.rm ?? 116), t: 16, b: 30 };
    const x0 = mi(cfg.from), x1 = mi(cfg.to);
    const X = v => m.l + (mi(v) - x0) / Math.max(1, x1 - x0) * (Wd - m.l - m.r);
    const ys = ticksY(cfg.min || 0, cfg.max, nar ? 4 : 5), ylo = ys[0], yhi = ys[ys.length - 1];
    const Y = v => H - m.b - (v - ylo) / (yhi - ylo) * (H - m.t - m.b);
    let s = '';
    if (cfg.defs) s += cfg.defs;
    if (cfg.band) s += `<rect x="${X(cfg.band[0]) - 4}" y="${m.t}" width="${X(cfg.band[1]) - X(cfg.band[0]) + 8}" height="${H - m.t - m.b}" fill="rgba(255,111,145,.09)"/>`;
    ys.forEach(v => s += `<line x1="${m.l}" x2="${Wd - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${cfg.grid || 'var(--rule)'}"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${cfg.yf ? cfg.yf(v) : v}</text>`);
    for (let y = +cfg.from.slice(0, 4); !cfg.noyears && y <= +cfg.to.slice(0, 4); y++) { const d = y + '-01-01'; if (d < cfg.from || d > cfg.to) continue;
      s += `<line x1="${X(d)}" x2="${X(d)}" y1="${H - m.b}" y2="${H - m.b + 5}" stroke="var(--cloud2)"/><text x="${X(d) + 3}" y="${H - 8}">${y}</text>`; }
    if (cfg.qlabels) cfg.qlabels.forEach(([d, t]) => s += `<text x="${X(d)}" y="${H - 8}" text-anchor="middle">${esc(t)}</text>`);
    s += `<line x1="${m.l}" x2="${Wd - m.r}" y1="${Y(Math.max(0, ylo))}" y2="${Y(Math.max(0, ylo))}" stroke="var(--cloud2)"/>`;
    if (cfg.area) { const a = cfg.area; s += `<path d="${a.map((p, i) => (i ? 'L' : 'M') + X(p.m) + ',' + Y(p.hi)).join('')}${a.slice().reverse().map(p => 'L' + X(p.m) + ',' + Y(p.lo)).join('')}Z" fill="${cfg.areaFill || 'rgba(255,138,61,.22)'}"/>`; }
    if (cfg.bars) { const bw = Math.max(3, (Wd - m.l - m.r) / (x1 - x0 + 1) * (cfg.bw || .66));
      cfg.bars.forEach(p => { const hot = p.m === cfg.hot; const y0 = Y(0), y1 = Y(p.v); const top = Math.min(y0, y1), h = Math.max(1, Math.abs(y0 - y1));
        s += `<rect class="bar${p.v < 0 ? ' neg' : ''}" x="${X(p.m) - bw / 2}" y="${top}" width="${bw}" height="${h}" rx="2" fill="${hot ? (cfg.hotc || 'var(--rose)') : (p.v < 0 ? '#6b5a72' : (cfg.barc || '#6b7698'))}"/>`; });
      if (cfg.note) { const p = cfg.bars.find(b => b.m === cfg.hot); const left = X(p.m) < (Wd - m.l - m.r) * .55 + m.l, tx = left ? X(p.m) + 12 : X(p.m) - 12, an = left ? 'start' : 'end', ny = Math.min(Y(p.v) + 16, H - m.b - 26);
        s += `<text class="lab" x="${tx}" y="${ny}" text-anchor="${an}">${esc(cfg.note[0])}</text><text x="${tx}" y="${ny + 18}" text-anchor="${an}">${esc(cfg.note[1])}</text>`; }
      if (cfg.dim) { const half = bw / 2 + 3, a0 = X(cfg.dim[0]) - half, a1 = X(cfg.dim[1]) + half, top = m.t, hh = H - m.t - m.b;
        if (a0 > m.l) s += `<rect x="${m.l}" y="${top}" width="${a0 - m.l}" height="${hh}" fill="var(--night)" opacity=".62"/>`;
        if (a1 < Wd - m.r) s += `<rect x="${a1}" y="${top}" width="${Wd - m.r - a1}" height="${hh}" fill="var(--night)" opacity=".62"/>`; } }
    const ends = [];
    (cfg.series || []).forEach(se => { const pts = se.pts.filter(p => p.v != null); if (!pts.length) return;
      const d = pts.map((p, i) => (i && (!cfg.gapMax || mi(p.m) - mi(pts[i - 1].m) <= cfg.gapMax) ? 'L' : 'M') + X(p.m).toFixed(1) + ',' + Y(p.v).toFixed(1)).join('');
      if (se.glow) s += `<path d="${d}" fill="none" stroke="${se.c}" stroke-width="10" opacity=".25" stroke-linejoin="round" stroke-linecap="round"/>`;
      s += `<path class="ln" d="${d}" fill="none" stroke="${se.c}" stroke-width="${se.w || 2}" stroke-linejoin="round" stroke-linecap="round" ${se.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
      if (cfg.dots || se.dots) pts.forEach(p => s += `<circle cx="${X(p.m)}" cy="${Y(p.v)}" r="${nar ? 2.5 : 3.5}" fill="${se.c}" stroke="var(--eve)" stroke-width="1.5"/>`);
      if (!se.nolab) { const last = pts[pts.length - 1], val = cfg.ef ? cfg.ef(last.v) : last.v; ends.push({ y: Y(last.v), t: nar ? String(val) : se.name + ' ' + val, x: X(last.m) }); } });
    ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
    ends.forEach(e => s += `<text class="lab" x="${e.x + 6}" y="${e.y + 4}">${esc(e.t)}</text>`);
    if (cfg.extra) s += cfg.extra(X, Y, Wd, H, m);
    s += `<line class="cx" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" stroke="var(--cloud)" stroke-dasharray="3 3" opacity="0"/><rect x="${m.l}" y="${m.t}" width="${Wd - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent" class="ov"/>`;
    el.innerHTML = `<svg>${s}</svg>`; animate(el);
    if (!cfg.tip) return;
    const ov = el.querySelector('.ov'), cx = el.querySelector('.cx');
    const months = [...new Set([...(cfg.bars || []).map(p => p.m), ...(cfg.series || []).flatMap(se => se.pts.filter(p => p.v != null).map(p => p.m))])].sort();
    ov.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(), px = e.clientX - r.left; let best = months[0];
      months.forEach(mm => { if (Math.abs(X(mm) - px) < Math.abs(X(best) - px)) best = mm; });
      cx.setAttribute('x1', X(best)); cx.setAttribute('x2', X(best)); cx.setAttribute('opacity', 1); showTip(e, cfg.tip(best)); });
    ov.addEventListener('pointerleave', () => { cx.setAttribute('opacity', 0); hideTip(); });
  });
}
const gs = (a, k, from) => g.filter(r => r.a === a && (!from || r.m >= from)).map(r => ({ m: r.m, v: r[k] }));
const tipG = (m, k, fmt, who = MAIN) => `<b>${lbl(m)}</b><br>` + who.map(a => { const r = g.find(x => x.m === m && x.a === a); return r && r[k] != null ? `${esc(a)}: ${fmt(r[k])}` : ''; }).filter(Boolean).join('<br>');

// hero flight path
const ic = gs('IndiGo', 'cr');
chart($('hero'), { from: '2023-01-01', to: '2026-09-01', max: 10, rm: 96, grid: 'rgba(255,255,255,.07)', series: [{ name: '', c: 'var(--glow)', w: 3.5, glow: true, dots: true, nolab: true, pts: ic }], yf: v => v + '%',
  extra: (X, Y, Wd) => { const p = ic.find(r => r.m === '2025-12-01'); const x = X(p.m), y = Y(p.v);
    return `<g transform="translate(${x - 14},${y - 34}) rotate(-35 14 14)"><path d="M2 13l8-2 4-8h2l-2 8 6 1 2-2h1l-1 4 1 4h-1l-2-2-6 1 2 8h-2l-4-8-8-2z" fill="#fff4ea" transform="rotate(90 12 12)"/></g><text class="glab" x="${x - 16}" y="${y + 6}" text-anchor="end">${Wd < 520 ? '9.65% cancelled' : 'Dec 2025: 9.65% of flights cancelled'}</text>`; },
  tip: m => { const r = g.find(x => x.m === m && x.a === 'IndiGo'); return `<b>${lbl(m)}</b><br>IndiGo cancelled ${r.cr}%<br>On time ${r.otp ?? '–'}%`; } });


// ---------- scroll story: the crisis, step by step (sticky chart, steps scroll past)
const pcs = ind.filter(r => r.pc != null);
const pcAt = m => (ind.find(r => r.m === m) || {}).pc;
const ig = m => g.find(r => r.a === 'IndiGo' && r.m === m) || {};
const calm = pcs.filter(r => r.m <= '2025-09-01'), calmMax = calm.reduce((a, r) => r.pc > a.pc ? r : a);
const after = pcs.filter(r => r.m >= '2026-02-01');
$('st0').textContent = `In a normal month, about ${IN(nPc)} passengers had a flight cancelled, across all airlines. The worst month before the crisis was ${lbl(calmMax.m)} (${IN(calmMax.pc)}), during the monsoon.`;
$('st1').textContent = `From 1 November, pilots had to get more rest between flights. IndiGo's on-time rate fell to ${ig('2025-11-01').otp}% and it cancelled ${ig('2025-11-01').cr}% of its flights. ${IN(pcAt('2025-11-01'))} passengers were affected, which still looked manageable.`;
$('st2').textContent = `${IN(dec.pc)} passengers had their flight cancelled. IndiGo cancelled ${ig('2025-12-01').cr}% of its flights, about 1 in 10. Almost two-thirds of all cancellations were because of crew and scheduling problems.`;
$('st3').textContent = `By February, IndiGo was cancelling just ${ig('2026-02-01').cr}% of its flights. Since then, about ${IN(after.reduce((a, r) => a + r.pc, 0) / after.length)} passengers a month have had a flight cancelled, back to normal.`;
const STORY = [
  { f: ['2023-01-01', '2025-09-01'], hot: calmMax.m, note: ['Normal: ~' + IN(nPc) + ' a month', 'monsoon peak ' + lbl(calmMax.m)] },
  { f: ['2025-10-01', '2025-11-01'], hot: '2025-11-01', note: ['Nov 2025: ' + IN(pcAt('2025-11-01')), 'new pilot rest rules'] },
  { f: ['2025-12-01', '2025-12-01'], hot: '2025-12-01', note: ['Dec 2025: ' + IN(dec.pc), '9.8 lakh of them IndiGo'] },
  { f: ['2026-02-01', '2026-09-01'], hot: '2026-02-01', note: ['Feb 2026: ' + IN(pcAt('2026-02-01')), 'back to normal'] }];
const drawStory = i => { const S = STORY[i];
  chart($('spike'), { from: '2023-01-01', to: '2026-09-01', max: 1100000, rm: 16, bars: pcs.map(r => ({ m: r.m, v: r.pc })), hot: S.hot, note: S.note,
    dim: S.f, yf: v => v >= 100000 ? (v / 100000) + 'L' : v ? (v / 1000) + 'k' : '0',
    tip: m => { const r = ind.find(x => x.m === m); return `<b>${lbl(m)}</b><br>${IN(r.pc)} passengers cancelled<br>Cancellation rate ${r.cr}%`; } }); };
drawStory(0);
let storyI = 0;
const stepIO = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const i = +e.target.dataset.s;
  document.querySelectorAll('.step').forEach(s => s.classList.toggle('on', s === e.target)); if (i !== storyI) { storyI = i; drawStory(i); } }),
  { rootMargin: '-45% 0px -45% 0px' });
document.querySelectorAll('.step').forEach(s => stepIO.observe(s));
document.querySelector('.step').classList.add('on');

// ---------- control chart (statistical process control)
const SPCA = ['IndiGo', 'Air India Group', 'Akasa Air'], SPC = { a: 'IndiGo', k: 'on_time_pct' };
$('spcA').innerHTML = SPCA.map(a => `<button data-a="${esc(a)}" aria-pressed="${a === SPC.a}">${esc(a)}</button>`).join('');
const drawSPC = () => {
  const pts = D.spc.filter(r => r.a === SPC.a && r.k === SPC.k), p0 = pts[0], isOtp = SPC.k === 'on_time_pct';
  const out = pts.filter(r => r.o), u = isOtp ? '%' : '%';
  $('spcT').textContent = `${SPC.a}: ${isOtp ? 'share of flights on time' : 'share of flights cancelled'}, each month with a report`;
  const vals = pts.map(r => r.v).concat([p0.hi]), max = isOtp ? 100 : Math.max(2, Math.ceil(Math.max(...vals) * 1.1)), min = isOtp ? Math.max(0, Math.floor(Math.min(...pts.map(r => r.v), p0.lo) / 10) * 10 - 10) : 0;
  chart($('spc'), { from: '2023-01-01', to: '2026-09-01', min, max, rm: 20, gapMax: 4, band: ['2025-12-01', '2026-02-01'],
    area: [{ m: '2023-01-01', lo: p0.lo, hi: p0.hi }, { m: '2026-09-01', lo: p0.lo, hi: p0.hi }], areaFill: 'rgba(255,255,255,.07)',
    series: [{ name: '', c: '#cfd6ea', w: 1.6, nolab: true, dots: true, pts: pts.map(r => ({ m: r.m, v: r.v })) }],
    yf: v => v + u,
    extra: (X, Y, Wd, H, m) => {
      let s = `<line x1="${m.l}" x2="${Wd - m.r}" y1="${Y(p0.c)}" y2="${Y(p0.c)}" stroke="var(--cloud2)" stroke-dasharray="5 4"/>`;
      s += `<text x="${m.l + 6}" y="${Y(p0.hi) - 6}">upper ${p0.hi.toFixed(isOtp ? 0 : 1)}${u}</text><text x="${m.l + 6}" y="${Y(p0.lo) + 15}">lower ${p0.lo.toFixed(isOtp ? 0 : 1)}${u}</text>`;
      s += `<line x1="${X('2025-06-01')}" x2="${X('2025-06-01')}" y1="${m.t}" y2="${H - m.b}" stroke="var(--rule2)"/><text x="${X('2025-06-01') - 6}" y="${m.t + 12}" text-anchor="end">normal range set up to here</text>`;
      out.forEach(r => { s += `<circle cx="${X(r.m)}" cy="${Y(r.v)}" r="6.5" fill="var(--rose)" stroke="var(--night)" stroke-width="2"/>`; });
      const key = out.filter(r => r.m >= '2025-10-01').slice(0, 2);
      key.forEach((r, i) => { const x = X(r.m), y = Y(r.v); s += `<text class="glab" x="${x - 10}" y="${y + (isOtp ? 22 + i * 16 : -12 - i * 16)}" text-anchor="end">${lbl(r.m)}: ${r.v}${u}</text>`; });
      return s; },
    tip: mm => { const r = pts.find(x => x.m === mm); return r ? `<b>${lbl(mm)}</b><br>${r.v}${u}${r.o ? '<br><b style="color:#c2185b">Outside the normal range</b>' : ''}<br>Normal range: ${r.lo}–${r.hi}${u}` : ''; } });
  const before = out.filter(r => r.m <= '2025-06-01').length, recent = out.filter(r => r.m > '2025-06-01');
  $('spcStats').innerHTML = [
    [String(out.length), `months where ${SPC.a} was outside its normal range (${isOtp ? 'on time' : 'cancellations'}), out of ${pts.length}.`],
    [recent.length ? lbl(recent[0].m) : '–', recent.length ? `the first warning after June 2025${recent[0].m === '2025-11-01' ? ': one month before the December collapse.' : '.'}` : 'no warnings after June 2025.'],
    [String(before), 'warnings before June 2025, mostly in the monsoon, when bad weather delays flights. So a warning means "take a closer look", not "crisis".']
  ].map(([n, t]) => `<div class="panel"><div class="big">${esc(n)}</div><p>${esc(t)}</p></div>`).join(''); };
$('spcA').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SPC.a = b.dataset.a; $('spcA').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawSPC(); });
$('spcK').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SPC.k = b.dataset.k; $('spcK').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawSPC(); });
drawSPC();

// ---------- market: who gained, how long, concentration
const SH = D.shift, SHG = ['IndiGo', 'Air India Group', 'SpiceJet', 'Akasa Air', 'Others'], SHC = { ...COL, Others: '#8f9abb' };
const d12 = SHG.map(a => ({ a, d: (SH.find(r => r.m === '2025-12-01' && r.a === a) || {}).d || 0 }));
const dmax = Math.max(...d12.map(r => Math.abs(r.d)));
$('shiftD').innerHTML = d12.map(r => { const w = Math.abs(r.d) / dmax * 50;
  return `<div class="dv"><span>${esc(r.a)}</span><span class="t"><b style="${r.d >= 0 ? 'left:50%' : 'right:50%'};width:${w}%;background:${r.d >= 0 ? 'var(--good)' : 'var(--rose)'}"></b></span><span class="v ${r.d >= 0 ? 'up' : 'dn'}">${r.d > 0 ? '+' : ''}${r.d.toFixed(1)}</span></div>`; }).join('');
$('shKey').innerHTML = SHG.slice(0, 4).map(a => `<span><i style="background:${SHC[a]}"></i>${esc(a)}</span>`).join('');
chart($('shiftL'), { from: '2025-07-01', to: '2026-09-01', min: -6, max: 4, rm: 64, dots: true, band: ['2025-12-01', '2026-02-01'],
  series: SHG.slice(0, 4).map(a => ({ name: a.split(' ')[0], c: SHC[a], pts: SH.filter(r => r.a === a).map(r => ({ m: r.m, v: r.d })) })),
  ef: v => (v > 0 ? '+' : '') + v.toFixed(1), yf: v => (v > 0 ? '+' : '') + v,
  tip: m => `<b>${lbl(m)}</b><br>` + SHG.slice(0, 4).map(a => { const r = SH.find(x => x.m === m && x.a === a); return r ? `${esc(a)}: ${r.d > 0 ? '+' : ''}${r.d.toFixed(1)} pts` : ''; }).filter(Boolean).join('<br>') });
const hDec = HH.find(r => r.m === '2025-12-01'), hFirst = HH[0];
$('mktDek').textContent = `In December 2025, IndiGo's share of passengers dropped by ${Math.abs(d12[0].d).toFixed(1)} percentage points. Air India (+${d12[1].d.toFixed(1)}) and SpiceJet (+${d12[2].d.toFixed(1)}) picked up most of those passengers, but only for a month or two. After that, the two biggest airline groups carried a bigger share of passengers than ever before.`;
chart($('hhi'), { from: HH[0].m, to: HH[HH.length - 1].m, min: 0, max: 6000, rm: 70, band: ['2025-12-01', '2026-02-01'],
  series: [{ name: 'HHI', c: 'var(--glow)', w: 2.5, glow: true, pts: HH.map(r => ({ m: r.m, v: r.hhi })) }], ef: v => IN(v), yf: v => IN(v),
  extra: (X, Y, Wd, H, m) => `<line x1="${m.l}" x2="${Wd - m.r}" y1="${Y(1800)}" y2="${Y(1800)}" stroke="var(--rose)" stroke-dasharray="6 4"/>`
    + `<text x="${m.l + 8}" y="${Y(1800) - 8}" style="fill:var(--rose)">1,800: highly concentrated</text>`
    + `<circle cx="${X(hMax.m)}" cy="${Y(hMax.hhi)}" r="5" fill="var(--glow2)"/><text class="glab" x="${X(hMax.m) - 8}" y="${Y(hMax.hhi) - 14}" text-anchor="end">Highest ever: ${IN(hMax.hhi)}, ${lbl(hMax.m)}</text>`
    + `<text class="ann" x="${X(hDec.m)}" y="${Y(hDec.hhi) + 26}" text-anchor="middle">Dec 2025 dip: ${IN(hDec.hhi)}</text>`,
  tip: m => { const r = HH.find(x => x.m === m); return r ? `<b>${lbl(m)}</b><br>HHI ${IN(r.hhi)}<br>Top 2 groups: ${r.top2}%<br>Leader: ${r.lead}%` : ''; } });

// ---------- money: profit and operations, two aligned charts (no dual axis)
const OF = D.opsfin, qmo = r => r.qe.slice(0, 8) + '01';
const addM = (m, k) => { const t = mi(m) + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}-01`; };
const oF = addM(qmo(OF[0]), -2), oT = addM(qmo(OF[OF.length - 1]), 2);
const opsTip = m => { const r = OF.find(x => qmo(x) === m); return r ? `<b>${esc(r.f)}</b> (quarter to ${lbl(m)})<br>Net profit ₹${IN(r.np)} cr<br>Revenue ₹${IN(r.rev)} cr<br>On time ${r.otp ?? '–'}%${r.n ? ` (${r.n} report month${r.n > 1 ? 's' : ''})` : ''}` : ''; };
const qlab = OF.filter((r, i) => i % 2 === 1).map(r => [qmo(r), r.f]);
chart($('indC'), { from: oF, to: oT, min: -3000, max: 3200, rm: 20, bw: 2.2, noyears: true, bars: OF.map(r => ({ m: qmo(r), v: r.np })), hot: '2025-12-01', hotc: 'var(--glow)', yf: v => v ? (v / 1000) + 'k' : '0', tip: opsTip });
chart($('opsO'), { from: oF, to: oT, min: 60, max: 100, rm: 20, noyears: true, gapMax: 3, qlabels: qlab, dots: true,
  series: [{ name: '', c: 'var(--s1)', w: 2, nolab: true, pts: OF.map(r => ({ m: qmo(r), v: r.otp })) }], yf: v => v + '%', tip: opsTip });
const lossQ = OF.filter(r => r.qe >= '2026-01-01' && r.np < 0);
$('moneyDek').textContent = `In October–December 2025, IndiGo took in ${((qB.rev / qA.rev - 1) * 100).toFixed(1)}% more money than a year before, but its profit fell by ${Math.abs(profitChg)}%. Then in 2026 it lost money in ${lossQ.length} quarters, even though ${Math.min(...lossQ.map(r => r.otp)).toFixed(0)}–${Math.max(...lossQ.map(r => r.otp)).toFixed(0)}% of its flights were on time.`;
$('indCap').textContent = `Orange = October–December 2025, the crisis quarter: a profit of ₹${IN(qB.np)} crore, down from ₹${IN(qA.np)} crore a year before. Quarters without a dot had no DGCA report.`;

$('msKey').innerHTML = MAIN.map(a => `<span><i style="background:${COL[a]}"></i>${esc(a)}</span>`).join('');
chart($('share'), { from: '2023-01-01', to: '2026-09-01', max: 70, band: ['2025-12-01', '2026-02-01'], series: MAIN.map(a => ({ name: a, c: COL[a], pts: gs(a, 'ms') })), ef: v => v.toFixed(1) + '%', yf: v => v + '%', tip: m => tipG(m, 'ms', v => v.toFixed(1) + '%') });
$('otpKey').innerHTML = MAIN.map(a => `<span><i style="background:${COL[a]}"></i>${esc(a)}</span>`).join('');
chart($('otp'), { from: '2025-06-01', to: '2026-09-01', max: 100, rm: 96, dots: true, band: ['2025-12-01', '2026-02-01'], series: MAIN.map(a => ({ name: a, c: COL[a], pts: gs(a, 'otp', '2025-06-01') })), ef: v => v.toFixed(0) + '%', yf: v => v + '%', tip: m => tipG(m, 'otp', v => v.toFixed(1) + '%') });
chart($('spice'), { from: '2023-01-01', to: '2026-09-01', max: 8, rm: 96, series: [{ name: 'SpiceJet', c: 'var(--s4)', w: 2.5, pts: gs('SpiceJet', 'ms') }], ef: v => v.toFixed(1) + '%', yf: v => v + '%', tip: m => { const r = g.find(x => x.m === m && x.a === 'SpiceJet'); return `<b>${lbl(m)}</b><br>Share ${r.ms}%` + (r.cr != null ? `<br>Cancelled ${r.cr}%` : ''); } });
chart($('bom'), { from: '2023-01-01', to: '2026-09-01', max: 100, rm: 90, dots: true, series: [{ name: 'Others', c: '#8f9abb', pts: D.bom.map(r => ({ m: r.m, v: r.rest })) }, { name: 'Mumbai', c: 'var(--rose)', w: 2.5, pts: D.bom.map(r => ({ m: r.m, v: r.bom })) }], ef: v => v.toFixed(0) + '%', yf: v => v + '%', tip: m => { const r = D.bom.find(x => x.m === m); return `<b>${lbl(m)}</b><br>Mumbai ${r.bom}%<br>Other three ${r.rest}%`; } });

const cc = ind.filter(r => r.cc != null);
chart($('compC'), { from: '2023-01-01', to: '2026-09-01', max: 2600, rm: 20, bars: cc.map(r => ({ m: r.m, v: r.cc })), hot: '2025-12-01', hotc: 'var(--glow)', yf: v => v ? IN(v) : '0', tip: m => { const r = ind.find(x => x.m === m); return `<b>${lbl(m)}</b><br>Cancellations: ₹${IN(r.cc)} lakh<br>Delays: ₹${IN(r.cy)} lakh<br>Denied boarding: ₹${IN(r.cd)} lakh`; } });

const fc = D.fc, fp = fc.points, last = ind.filter(r => r.p != null);
chart($('fcC'), { from: '2023-01-01', to: fp[fp.length - 1].m, min: 100, max: 160, rm: 84, area: [{ m: last[last.length - 1].m, lo: last[last.length - 1].p, hi: last[last.length - 1].p }, ...fp],
  series: [{ name: 'Actual', c: '#c9bfd0', pts: last.map(r => ({ m: r.m, v: r.p })) }, { name: 'Forecast', c: 'var(--glow)', w: 2.5, dash: true, dots: true, pts: [{ m: last[last.length - 1].m, v: last[last.length - 1].p }, ...fp.map(p => ({ m: p.m, v: p.p }))] }],
  ef: v => v.toFixed(0), yf: v => v, tip: m => { const p = fp.find(x => x.m === m); if (p) return `<b>${lbl(m)} forecast</b><br>${p.p} lakh (range ${p.lo}–${p.hi})`; const r = ind.find(x => x.m === m); return `<b>${lbl(m)}</b><br>${r.p} lakh passengers`; } });
{ const now = new Date(), cur = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`, lastP = fp[fp.length - 1];
  const FM = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  $('fcH').textContent = `About ${(lastP.p / 100).toFixed(2)} crore passengers expected in ${FM[+lastP.m.slice(5, 7) - 1]} ${lastP.m.slice(0, 4)}`;
  const over = fp.filter(p => p.m < cur);
  $('fcNote').textContent = `Based on the latest DGCA report (${lbl(ind[ind.length - 1].m)}). The forecast always looks 3 months ahead and moves forward by itself when a new report comes out.` +
    (over.length ? ` ${over.map(p => lbl(p.m)).join(' and ')} ${over.length > 1 ? 'have' : 'has'} already passed, but DGCA hasn't published the numbers yet, so ${over.length > 1 ? 'they are' : 'it is'} still an estimate. You can check it when the report comes out.` : ''); }
$('fcTxt').textContent = `Forecast: ${fp.map(p => `${lbl(p.m)} about ${p.p.toFixed(0)} lakh`).join(', ')}. I tested this method on ${fc.n_tests} past predictions: on average it was off by ${fc.mape_pct}%. That's the shaded band.`;

// ---------- altitude rail + progress
const secs = [...document.querySelectorAll('[data-alt]')];
const railT = $('railT');
const layers = secs.filter((s, i, a) => i === 0 || s.dataset.layer !== a[i - 1].dataset.layer);
const LN = layers.map(s => s.dataset.layer), pos = i => (i / (LN.length - 1) * 100);
railT.innerHTML = layers.map((s, i) => `<a class="lay" href="#${s.id}" data-l="${esc(s.dataset.layer)}" style="top:${pos(i)}%">${esc(s.dataset.layer)}</a><div class="tick" style="top:${pos(i)}%">${IN(+s.dataset.alt / 1000)}k</div>`).join('');
const plane = $('plane'), altEl = $('alt'), prog = $('prog');
const onScroll = () => { const mid = scrollY + innerHeight * 0.4; let i = 0; secs.forEach((s, k) => { if (s.offsetTop <= mid) i = k; });
  const a = secs[i], b = secs[Math.min(i + 1, secs.length - 1)]; const t = b === a ? 0 : Math.min(1, Math.max(0, (mid - a.offsetTop) / Math.max(1, b.offsetTop - a.offsetTop)));
  const alt = (+a.dataset.alt) + ((+b.dataset.alt) - (+a.dataset.alt)) * t;
  const li = LN.indexOf(a.dataset.layer), lj = LN.indexOf(b.dataset.layer);
  plane.style.top = pos(li + (lj - li) * t) + '%'; altEl.textContent = IN(Math.round(alt / 100) * 100) + ' ft · ' + a.dataset.layer;
  railT.querySelectorAll('.lay').forEach(l => l.classList.toggle('on', l.dataset.l === a.dataset.layer));
  prog.style.width = (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 100) + '%'; };
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// ---------- monthly brief
if (D.brief) { $('briefTitle').textContent = 'Monthly brief for ' + lbl(D.brief.month) + ', the latest DGCA report (updates automatically)';
  $('briefBody').innerHTML = `<ul class="clean">${D.brief.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul><p class="small">Written automatically from the database each month.</p>`; }
else $('briefBox').remove();

const tableHtml = (cols, rows) => `<div class="sqlout"><table><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 200).map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

// ---------- live SQL (sql.js loads on first use)
const PRESETS = [
  ['Market concentration (HHI)', `SELECT month_date, hhi, top2_share_pct, leader_share_pct\nFROM v_market_concentration\nWHERE month_date >= '2025-06-01'\nORDER BY month_date;`],
  ['Who gained in Dec 2025', `SELECT airline_group, base_share_pct, market_share_pct, shift_pp\nFROM v_share_shift\nWHERE month_date = '2025-12-01'\nORDER BY shift_pp DESC;`],
  ['Control chart flags', `SELECT airline_group, metric, month_date, value, lower_limit, upper_limit\nFROM v_control_chart\nWHERE out_of_control = 1 AND month_date >= '2025-07-01'\nORDER BY month_date;`],
  ['Profit vs operations', `SELECT q.fiscal_label, q.net_profit_cr, ROUND(AVG(g.otp_pct), 1) AS avg_on_time,\n  COUNT(g.otp_pct) AS report_months\nFROM fact_indigo_quarter q\nLEFT JOIN v_group_month g ON g.airline_group = 'IndiGo'\n  AND g.month_date BETWEEN date(q.quarter_end, 'start of month', '-2 months') AND q.quarter_end\nGROUP BY q.quarter_end ORDER BY q.quarter_end;`],
  ['Crisis vs normal', `SELECT month_date, cancellation_rate_pct, complaints, pax_affected_cancellations, comp_cancel_lakh\nFROM fact_industry_month\nWHERE source_file IS NOT NULL\nORDER BY pax_affected_cancellations DESC\nLIMIT 8;`],
  ['Market share change (LAG)', `SELECT month_date, airline_group, market_share_pct,\n  ROUND(market_share_pct - LAG(market_share_pct) OVER (PARTITION BY airline_group ORDER BY month_date), 1) AS change_pts\nFROM v_group_month\nWHERE airline_group = 'IndiGo' AND month_date >= '2025-09-01';`],
  ['Worst airport each month (RANK)', `WITH x AS (\n  SELECT month_date, airport_code, AVG(otp_pct) AS otp\n  FROM fact_airline_airport_otp\n  WHERE airport_code IN ('BLR','DEL','HYD','BOM')\n  GROUP BY 1, 2)\nSELECT airport_code, COUNT(*) AS months_ranked_worst\nFROM (SELECT *, RANK() OVER (PARTITION BY month_date ORDER BY otp) AS r FROM x)\nWHERE r = 1 GROUP BY airport_code;`],
  ['Regional airlines', `SELECT airline_group, ROUND(AVG(otp_pct),1) AS otp, ROUND(AVG(cancellation_rate_pct),2) AS cancelled,\n  ROUND(AVG(complaints_per_10k),2) AS complaints_10k, ROUND(AVG(load_factor_pct),1) AS seats_filled\nFROM v_group_month\nWHERE month_date >= '2026-07-01'\nGROUP BY 1 ORDER BY seats_filled;`],
  ['Data audit', `SELECT month_date, coverage, recovered_from, airline_rows, airport_otp_rows,\n  checks_passed || ' of ' || checks_run AS checks\nFROM data_audit\nORDER BY month_date;`],
];
const box = $('sqlBox'), msg = $('sqlMsg'), out = $('sqlOut');
$('sqlPresets').innerHTML = PRESETS.map((p, i) => `<button class="btn ghost" data-i="${i}">${esc(p[0])}</button>`).join('');
box.value = PRESETS[0][1];
$('sqlPresets').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { box.value = PRESETS[+b.dataset.i][1]; run(); } });
let dbP = null;
const loadDb = () => dbP || (dbP = new Promise((res, rej) => { msg.textContent = 'Loading the database engine…';
  const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/sql-asm.js';
  sc.onload = () => initSqlJs().then(SQL => { const bin = atob(D.db_b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); res(new SQL.Database(u)); }).catch(rej);
  sc.onerror = () => { dbP = null; rej(new Error('Could not load sql.js from the CDN')); }; document.head.appendChild(sc); }));
async function run() {
  try { const db = await loadDb(); const t0 = performance.now(); const r = db.exec(box.value);
    if (!r.length) { out.innerHTML = ''; msg.textContent = 'Query ran. No rows returned.'; return; }
    const { columns, values } = r[r.length - 1];
    out.innerHTML = tableHtml(columns, values).replace(/^<div class="sqlout">|<\/div>$/g, '');
    msg.textContent = `${values.length} row${values.length === 1 ? '' : 's'} in ${(performance.now() - t0).toFixed(0)} ms` + (values.length > 200 ? ' (first 200 shown)' : '');
  } catch (e) { msg.textContent = 'Error: ' + e.message; }
}
$('sqlRun').addEventListener('click', run);

// ---------- airspace model
if (AIR) {
  const A = AIR, ST = { s: 'pakistan', r: 0 }, usdInr = 1 / C.fx.per_inr.USD;
  const scenName = { open: 'Open skies', pakistan: 'Pakistan closed', pak_iran: 'Pakistan closed + Iran avoided' };
  const ZC = { base: ['Afghanistan', 'Syria', 'Yemen', 'TERRAIN'], pak: ['Pakistan', 'SEA_BAND'], iran: ['Iran', 'Iraq'] };
  const maxPak = Math.max(...A.routes.map(r => (r.pakistan.km || 0) - (r.open.km || 0)));
  $('airTitle').textContent = `Two walls in the sky: Pakistan's closed airspace alone adds up to ${IN(Math.round(maxPak / 10) * 10)} km to flights from India`;
  const groups = [['Europe', r => ['LHR', 'BHX', 'CDG', 'FRA', 'AMS', 'VIE', 'CPH', 'MXP', 'IST'].includes(r.to)], ['North America', r => ['JFK', 'EWR', 'ORD', 'IAD', 'YYZ'].includes(r.to)], ['Central Asia & Caucasus', r => ['ALA', 'TAS', 'GYD'].includes(r.to)], ['Gulf & Middle East', r => ['DXB', 'DOH', 'JED'].includes(r.to)]];
  $('airR').innerHTML = groups.map(([g, f]) => `<optgroup label="${esc(g)}">${A.routes.map((r, i) => f(r) ? `<option value="${i}">${esc(r.from_city)} → ${esc(r.to_city)} (${esc(r.from)}–${esc(r.to)})</option>` : '').join('')}</optgroup>`).join('');
  const calc = (r, sc, price, lf) => { const ac = A.aircraft[r.aircraft], km = r[sc].km, extra = Math.max(0, km - r.open.km), hrs = extra / A.speed_kmh, fuel = hrs * ac.burn;
    const usd = fuel * price, pax = ac.seats * lf / 100; return { km, extra, hrs, fuel, co2: fuel * A.co2_per_t, usd, inr: usd * usdInr, perPax: usd * usdInr / pax, over: km > ac.range, ac }; };
  const hm = h => `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`;
  const drawMap = () => { const el = $('map'), Wd = el.clientWidth, H = el.clientHeight, r = A.routes[ST.r];
    const pts = ['open', 'pakistan', 'pak_iran'].flatMap(k => r[k].line || []);
    let lo0 = Math.min(...pts.map(p => p[0])), lo1 = Math.max(...pts.map(p => p[0])), la0 = Math.min(...pts.map(p => p[1])), la1 = Math.max(...pts.map(p => p[1]));
    const pad = Math.max(4, (lo1 - lo0) * 0.08); lo0 -= pad; lo1 += pad; la0 -= pad * .7; la1 += pad * .7;
    const kx = Math.cos((la0 + la1) / 2 * Math.PI / 180), sc = Math.min(Wd / ((lo1 - lo0) * kx), H / (la1 - la0));
    const ox = (Wd - (lo1 - lo0) * kx * sc) / 2, oy = (H - (la1 - la0) * sc) / 2;
    const P = ([lo, la]) => [(ox + (lo - lo0) * kx * sc).toFixed(1), (oy + (la1 - la) * sc).toFixed(1)];
    const ring = c => 'M' + c.map(P).map(q => q.join(',')).join('L') + 'Z';
    const land = D.land.type === 'MultiPolygon' ? D.land.coordinates : [D.land.coordinates];
    let s = `<defs><clipPath id="mc"><rect width="${Wd}" height="${H}"/></clipPath></defs><g clip-path="url(#mc)">`;
    s += `<path d="${land.map(poly => poly.map(ring).join('')).join('')}" fill="#26324a" stroke="#3a4766" stroke-width=".8" fill-rule="evenodd"/>`;
    const zone = (names, fill, stroke, on) => names.forEach(n => (A.zones[n] || []).forEach(c => s += `<path d="${ring(c)}" fill="${on ? fill : 'none'}" stroke="${stroke}" stroke-width="1" ${on ? '' : 'stroke-dasharray="4 3"'} opacity="${on ? 1 : .55}"/>`));
    zone(ZC.base, 'rgba(152,135,143,.30)', 'rgba(152,135,143,.6)', true);
    zone(ZC.iran, 'rgba(242,193,78,.30)', 'rgba(242,193,78,.8)', ST.s === 'pak_iran');
    zone(ZC.pak, 'rgba(255,111,145,.34)', 'rgba(255,111,145,.9)', ST.s !== 'open');
    const line = (k, col, w, dash) => { const L = r[k].line; if (!L) return; const d = 'M' + L.map(P).map(q => q.join(',')).join('L');
      if (k === ST.s) s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="10" opacity=".22" stroke-linecap="round"/>`;
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${k === ST.s ? 3.2 : w}" ${dash ? 'stroke-dasharray="6 5"' : ''} opacity="${k === ST.s ? 1 : .55}" stroke-linecap="round" stroke-linejoin="round"/>`; };
    line('open', '#c9bfd0', 1.6, true); line('pakistan', '#ff8a3d', 1.6); line('pak_iran', '#ff6f91', 1.6);
    [r.from, r.to].forEach(c => { const ap = A.airports[c], q = P([ap[1], ap[0]]); s += `<circle cx="${q[0]}" cy="${q[1]}" r="5" fill="#fff4ea" stroke="#192231" stroke-width="2"/><text class="lab" x="${+q[0] + 9}" y="${+q[1] - 8}">${esc(ap[2])}</text>`; });
    el.innerHTML = `<svg>${s}</g></svg>`; };
  const ro = new ResizeObserver(drawMap); ro.observe($('map'));
  const render = () => { const r = A.routes[ST.r], price = +$('fuel').value, lf = +$('lf').value;
    $('fuelV').textContent = `₹${(price * usdInr / 1e5).toFixed(2)} lakh a tonne ($${IN(price)})`; $('lfV').textContent = lf + '%';
    document.querySelectorAll('#scen button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === ST.s));
    const c = calc(r, ST.s, price, lf);
    $('readout').innerHTML = (ST.s === 'open' ? [[IN(c.km) + ' km', 'the normal shortest route, before April 2025'], ['–', 'no extra time'], ['–', 'no extra fuel'], ['–', 'no extra cost']] : [
      ['+' + IN(c.extra) + ' km', `longer than the normal route (${IN(c.km)} km in total)`],
      ['+' + hm(c.hrs), 'extra time in the air, at least'],
      [c.fuel.toFixed(1) + ' t', `extra fuel for a ${c.ac.seats}-seat ${r.aircraft}, and ${c.co2.toFixed(0)} tonnes of CO₂`],
      ['₹' + IN(c.perPax), `extra fuel cost per passenger (₹${(c.inr / 1e5).toFixed(1)} lakh for the whole flight)`]
    ]).map(([n, l]) => `<div class="panel"><div class="n">${esc(n)}</div><div class="l">${esc(l)}</div></div>`).join('');
    $('rangeWarn').innerHTML = c.over ? `<div class="warnbox"><b>Too far for this plane.</b> A ${esc(r.aircraft)} can fly about ${IN(c.ac.range)} km without stopping, and this route is now ${IN(c.km)} km. So the flight needs a fuel stop, a different plane, or fewer passengers and bags.</div>` : `<p class="small" style="margin-top:12px">A ${esc(r.aircraft)} can fly about ${IN(c.ac.range)} km without stopping, so this route still fits. A completely full plane can fly a little less.</p>`;
    $('airT').tBodies[0].innerHTML = A.routes.map((x, i) => [x, calc(x, ST.s, price, lf), i]).sort((p, q) => q[1].extra - p[1].extra).map(([x, k, i]) =>
      `<tr><td>${esc(x.from)}–${esc(x.to)}</td><td>${esc(x.aircraft)}</td><td>${IN(x.open.km)} km</td><td>${k.extra ? '+' + IN(k.extra) + ' km' : '–'}</td><td>${k.extra ? hm(k.hrs) : '–'}</td><td>${k.extra ? '₹' + IN(k.perPax) : '–'}</td><td class="${k.over ? 'bad' : ''}">${k.over ? 'Too far' : 'OK'}</td></tr>`).join('');
    drawMap(); };
  // reality checks (computed from the model)
  const iad = airRoute('DEL', 'IAD'), na = A.routes.filter(r => ['JFK', 'EWR', 'ORD', 'IAD', 'YYZ'].includes(r.to));
  const naOver = na.filter(r => r.pak_iran.km > A.aircraft[r.aircraft].range).map(r => r.from + '–' + r.to);
  const longHaul = A.routes.filter(r => ['LHR', 'BHX', 'CDG', 'FRA', 'AMS', 'VIE', 'CPH', 'MXP', 'JFK', 'EWR', 'ORD', 'IAD', 'YYZ'].includes(r.to) && ['DEL', 'BOM'].includes(r.from));
  const maxH = Math.max(...longHaul.map(r => (r.pak_iran.km - r.open.km) / A.speed_kmh));
  const avg25 = longHaul.reduce((a, r) => a + calc(r, 'pakistan', 708, 85).usd, 0) / longHaul.length;
  const impliedDaily = 455e6 / 365 / avg25;
  const CK = [
    { tag: 'Delhi → Washington', big: IN(iad.pakistan.km) + ' km', unit: 'new route length, too far for its plane', v: 'Matches', vc: 'ok',
      model: `With Pakistan closed, the route grows to ${IN(iad.pakistan.km)} km. A 787-8 can only fly about ${IN(A.aircraft['B787-8'].range)} km without stopping.`,
      real: 'Air India stopped flying Delhi–Washington from September 2025.' },
    { tag: 'Flights to North America', big: `${naOver.length} of ${na.length}`, unit: 'routes become too long to fly non-stop', v: 'Matches', vc: 'ok',
      model: `With Iran avoided too, ${naOver.length} of ${na.length} routes become too long for their planes (${naOver.join(', ')}).`,
      real: 'Some of these flights now stop in Vienna to refuel.' },
    { tag: 'Extra time in the air', big: hm(maxH), unit: 'extra time at most, in my model', v: 'Lower, as expected', vc: 'mid',
      model: `The biggest extra time on a long route is about ${hm(maxH)}. That's the shortest possible detour.`,
      real: 'Air India reported up to 3 extra hours, because real planes must follow fixed air routes.' },
    { tag: 'The ₹' + IN(Math.round(455e6 * usdInr / 1e7 / 100) * 100) + ' crore question', big: IN(Math.round(impliedDaily / 10) * 10), unit: 'flights a day needed to explain the cost', v: 'Fuel isn\'t the main cost', vc: 'mid',
      model: `A typical affected long flight burns about ₹${(avg25 * usdInr / 1e5).toFixed(1)} lakh ($${IN(avg25)}) of extra fuel, at 2025 prices. Air India's yearly cost is estimated at about ₹${IN(Math.round(455e6 * usdInr / 1e7 / 100) * 100)} crore ($455 million). To reach that from fuel alone, you'd need about ${IN(Math.round(impliedDaily / 10) * 10)} such flights every day.`,
      real: 'Only 100–150 flights a day were affected. So most of the cost is cancelled routes, fuel stops and extra crew and plane hours.' }];
  $('checks').innerHTML = CK.map(c => `<div class="rc"><div class="rc-top"><span class="rc-tag">${esc(c.tag)}</span><span class="rc-v ${c.vc}">${c.vc === 'ok' ? '✓ ' : '≈ '}${esc(c.v)}</span></div>
    <div class="rc-big">${esc(c.big)}${c.unit ? `<small>${esc(c.unit)}</small>` : ''}</div>
    <div class="rc-sec"><div class="rc-h">My model</div><p>${esc(c.model)}</p></div>
    <div class="rc-sec real"><div class="rc-h">What really happened</div><p>${esc(c.real)}</p></div></div>`).join('');
  $('scen').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { ST.s = b.dataset.s; render(); } });
  $('airR').addEventListener('change', e => { ST.r = +e.target.value; render(); });
  ['fuel', 'lf'].forEach(id => $(id).addEventListener('input', render));
  $('airR').value = String(A.routes.findIndex(r => r.from === 'DEL' && r.to === 'LHR')); ST.r = +$('airR').value;
  render();
} else { $('airspace').remove(); }

// ---------- toolkit
const TABS = [['t-check', 'Should I book this flight?'], ['t-bag', 'Bag planner'], ['t-lay', 'Layover & getting there']];
$('tabs').innerHTML = TABS.map(([id, t], i) => `<button role="tab" id="tab-${id}" aria-controls="${id}" aria-selected="${i === 0}">${esc(t)}</button>`).join('');
const showTab = id => { TABS.forEach(([t]) => { $(t).classList.toggle('on', t === id); $('tab-' + t).setAttribute('aria-selected', t === id); }); };
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showTab(b.getAttribute('aria-controls')); });
showTab('t-check');
const opts = (el, list) => el.innerHTML = list.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
const APN = Object.fromEntries(C.airports.map(a => [a.code, a.city]));

// checker
const ckAir = [...new Set(D.checker.map(r => r.a))];
opts($('ckA'), ckAir.map(a => [a, a])); opts($('ckP'), C.airports.map(a => [a.code, `${a.city} (${a.code})`]));
const renderCk = () => { const a = $('ckA').value, p = $('ckP').value, b = brd(a), row = D.checker.find(r => r.a === a && r.code === p);
  const here = D.checker.filter(r => r.code === p && r.otp > 0).sort((x, y) => y.otp - x.otp);
  if (!row || row.otp == null) { $('ckOut').innerHTML = `<p>No on-time data for ${esc(a)} at ${esc(APN[p])} in Jul–Sep 2026.</p>`; return; }
  const ok = row.otp * (1 - (b.cr || 0) / 100) / 10;
  $('ckOut').innerHTML = `<div class="res">${ok.toFixed(1)} of 10</div><p>${esc(a)} flights at ${esc(APN[p])} actually fly and leave on time. (${row.otp}% leave on time, and ${(100 - (b.cr || 0)).toFixed(1)}% aren't cancelled.)</p>
  <table><tbody><tr><td>On time at this airport</td><td>${row.otp}%</td></tr><tr><td>Flights cancelled (whole airline)</td><td class="${b.cr > 5 ? 'bad' : ''}">${f(b.cr, 2, '%')}</td></tr><tr><td>Complaints per 10,000 passengers</td><td>${f(b.c10, 2)}</td></tr><tr><td>Best airline here</td><td class="hl">${esc(here[0].a)} (${here[0].otp}%)</td></tr></tbody></table>
  <p class="small" style="margin-top:8px">Overall rating: <span class="st ${status(b)[0]}">${status(b)[1]}</span></p>`; };
['ckA', 'ckP'].forEach(id => $(id).addEventListener('change', renderCk)); renderCk();

// bag planner
opts($('bgA'), C.baggage.map((b, i) => [i, b.airline]));
const meter = (v, lim, label) => { if (lim == null) return `<p>${esc(label)}: <b>${v} kg</b>. Limit depends on your fare; check the airline page.</p>`;
  const pct = Math.min(100, v / lim * 100), over = v > lim;
  return `<div style="margin-top:10px"><div style="display:flex;justify-content:space-between"><span>${esc(label)}</span><b>${v} / ${lim} kg</b></div><div class="meter ${over ? 'over' : ''}"><b style="width:${pct}%"></b></div><span class="small">${over ? `Over by ${(v - lim).toFixed(1)} kg: expect excess charges or move items.` : `${(lim - v).toFixed(1)} kg spare.`}</span></div>`; };
const renderBg = () => { const b = C.baggage[+$('bgA').value], intl = $('bgR').value === 'intl';
  const cab = Math.max(0, +$('bgC').value || 0), hold = Math.max(0, +$('bgH').value || 0);
  $('bgOut').innerHTML = `<h3>${esc(b.airline)}</h3>${meter(cab, b.cabin_kg, 'Cabin bag')}` +
    (intl ? `<p style="margin-top:12px">Check-in allowance (international): <b>${esc(b.intl_checked)}</b>. Check your ticket for the exact limit.</p><p>Your check-in bag: <b>${hold} kg</b></p>` : meter(hold, b.dom_checked_kg, 'Check-in bag'))
    + `<ul class="clean"><li>Cabin bag size: ${esc(b.cabin_size)}</li><li>Personal item: ${esc(b.personal)}</li><li>${esc(b.dom_note)}</li><li>Extra weight: ${esc(b.excess)}</li></ul>
    <p class="small">Source: <a href="${esc(b.url)}" rel="noopener">airline baggage page</a> · checked ${esc(C.checked_on)}. Tip: weigh bags at home; adding kilos online is cheaper than at the airport.</p>`; };
['bgA', 'bgR', 'bgC', 'bgH'].forEach(id => $(id).addEventListener('input', renderBg)); renderBg();

// layover
opts($('lyP'), C.airports.map(a => [a.code, `${a.city} (${a.code})`]));
const renderLy = () => { const a = C.airports.find(x => x.code === $('lyP').value), h = +$('lyH').value || 0;
  const go = h >= 6, ap = D.airports.find(x => x.code === a.code);
  $('lyOut').innerHTML = `<h3>${esc(a.name)}</h3><p class="small">${ap ? `Average on-time: ${ap.otp}% (all airlines)` : ''}</p>
  <h3 style="margin-top:12px">${go ? 'You have time to step out' : 'Stay inside the airport'}</h3>
  <p>${go ? 'With ' + h + ' hours, you can leave and come back. Allow at least 2 hours to return through security (3 for international).' : 'With less than 6 hours, leaving the airport is risky once you count travel time and security queues.'}</p>
  <ul class="clean">${(go ? a.outside : a.inside).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
  ${go ? `<p class="small">Inside the airport: ${esc(a.inside.join('; '))}.</p>` : ''}
  <p><b>Tip:</b> ${esc(a.tip)}</p><h3 style="margin-top:12px">Getting to and from the airport</h3><ul class="clean">${a.access.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
  <p class="small">Cab fares change with demand; compare live quotes in the apps. <a href="${esc(a.url)}" rel="noopener">Official airport website</a> · checked ${esc(C.checked_on)}</p>`; };
['lyP', 'lyH'].forEach(id => $(id).addEventListener('input', renderLy)); renderLy();

// flights & access
const RA = C.route_airports, allAp = [...RA.India.map(([c, n]) => [c, `${n} (${c})`]), ...RA.International.map(([c, n]) => [c, `${n} (${c}) · intl`])];
opts($('goF'), allAp); opts($('goT'), allAp); $('goT').value = 'DEL';
const d0 = new Date(Date.now() + 14 * 864e5); $('goD').value = d0.toISOString().slice(0, 10);
const renderGo = () => { const q = `Flights from ${$('goF').value} to ${$('goT').value} on ${$('goD').value}`; $('goL').href = 'https://www.google.com/travel/flights?q=' + encodeURIComponent(q); };
['goF', 'goT', 'goD'].forEach(id => $(id).addEventListener('input', renderGo)); renderGo();
// ---------- downloads (CSV built in the browser from the same data as the charts)
const csv = rows => { const cols = Object.keys(rows[0]); return [cols.join(','), ...rows.map(r => cols.map(c => { const v = r[c] == null ? '' : String(r[c]); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','))].join('\n'); };
const DLS = [
  ['Industry, by month', 'headwind_industry_month.csv', () => ind],
  ['Airline groups, by month', 'headwind_airline_groups.csv', () => g],
  ['Market concentration (HHI)', 'headwind_hhi.csv', () => HH],
  ['Control chart points', 'headwind_control_chart.csv', () => D.spc],
  ['IndiGo: profit vs operations', 'headwind_indigo_quarters.csv', () => OF],
  ['Airspace detours (26 routes)', 'headwind_airspace_routes.csv', () => AIR ? AIR.routes.map(r => ({ from: r.from, to: r.to, aircraft: r.aircraft, open_km: r.open.km, pakistan_km: r.pakistan.km, pak_iran_km: r.pak_iran.km })) : []]];
$('dl').innerHTML = DLS.map(([t, f], i) => `<button class="btn ghost" data-i="${i}">${esc(t)}<span>CSV ↓</span></button>`).join('');
let saver = null;   // inside the claude.ai preview, downloads go through its save feature; on GitHub Pages a normal download link works
if (window.claude && claude.use) claude.use('downloads').then(d => { saver = d; }).catch(() => {});
$('dl').addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return; const [, f, get] = DLS[+b.dataset.i], rows = get(); if (!rows.length) return;
  const text = csv(rows);
  if (saver) { try { await saver.save({ filename: f, data: text }); return; } catch (err) { return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = f; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });

// ---------- motion: reveal on scroll, count-up KPIs, active nav link
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll('.figure,.stats,.board2,.recs,.note-card').forEach(el => { if (!el.closest('.sticky')) el.classList.add('rv'); });
const rvIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rvIO.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.rv').forEach(el => reduce ? el.classList.add('in') : rvIO.observe(el));
// slot-machine numbers: every digit spins, then the digits lock in one by one from left to right
const slot = el => { const [, , , v, f] = kpis[+el.dataset.i], final = f(v), chars = [...final], digits = chars.map((c, i) => /\d/.test(c) ? i : -1).filter(i => i >= 0);
  const spinFor = 650, step = 110, t0 = performance.now(); el.classList.add('spin');
  const tick = t => { const dt = t - t0; let done = true;
    el.textContent = chars.map((c, i) => { const k = digits.indexOf(i); if (k < 0) return c; if (dt >= spinFor + k * step) return c; done = false; return String(Math.floor(Math.random() * 10)); }).join('');
    if (!done) setTimeout(() => requestAnimationFrame(tick), 45); else { el.textContent = final; el.classList.remove('spin'); el.classList.add('landed'); } };
  requestAnimationFrame(tick); };
const kpiEls = [...document.querySelectorAll('#kpis .n')];
if (!reduce) { const kIO = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { kpiEls.forEach((el, i) => setTimeout(() => slot(el), i * 180)); kIO.disconnect(); } }, { threshold: .4 });
  kIO.observe($('kpis')); }
const navA = [...document.querySelectorAll('#navl a')], navS = navA.map(a => document.querySelector(a.getAttribute('href')));
addEventListener('scroll', () => { const y = scrollY + 120; let k = -1; navS.forEach((s, i) => { if (s && s.offsetTop <= y) k = i; }); navA.forEach((a, i) => a.classList.toggle('on', i === k)); }, { passive: true });

}
