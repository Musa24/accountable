/* Shared sample figures, icons and small renderers for the three Accountable mockups.
   Every mockup shows the same data, so they can be compared on design alone.
   "Today" in the mockups is Saturday, December 5, 2026. */

const money = v => '$' + Math.round(v).toLocaleString('en-US');
const kmoney = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : '$' + Math.round(v / 1000) + 'K');

const ICONS = {
  layout: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  dollar: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
  kanban: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  stage: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  keyboard: '<path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>',
};
const icon = (name, size = 18) =>
  `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

/* Stage colours by meaning (spec 3.1 and 5.1). fill: bars and dots. badge/badgeInk: text on colour. */
const STAGES = [
  { key: 'new', name: 'New', prob: 10, fill: '#118AB2', badge: '#0F789B', badgeInk: '#FFFFFF', tint: '#D4EAF1' },
  { key: 'qualified', name: 'Qualified', prob: 25, fill: '#FFC145', badge: '#FFC145', badgeInk: '#073B4C', tint: '#FFF4DE' },
  { key: 'proposal', name: 'Proposal', prob: 50, fill: '#F78C6B', badge: '#F78C6B', badgeInk: '#073B4C', tint: '#FEEAE4' },
  { key: 'negotiation', name: 'Negotiation', prob: 75, fill: '#073B4C', badge: '#073B4C', badgeInk: '#FFFFFF', tint: '#DCE4E7' },
  { key: 'won', name: 'Won', prob: 100, fill: '#06D6A0', badge: '#06D6A0', badgeInk: '#073B4C', tint: '#D2F8EE' },
  { key: 'lost', name: 'Lost', prob: 0, fill: '#77939D', badge: '#CDD8DB', badgeInk: '#073B4C', tint: '#ECEFF0' },
];
const stage = key => STAGES.find(s => s.key === key);
const stageVars = s => `--st:${s.fill};--st-badge:${s.badge};--st-ink:${s.badgeInk};--st-tint:${s.tint}`;

const DATA = {
  today: 'Saturday, December 5, 2026',
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  revenueWon: [48000, 96500, 32000, 118000, 64000, 141500, 109000, 27500, 156000, 122000, 198500, 86000],
  dealsWon: [1, 2, 1, 2, 1, 2, 2, 1, 2, 2, 3, 2],
  dealsLost: [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 2, 1],
  kpi: {
    wonThisMonth: 86000, wonLastMonth: 198500,
    dealsThisMonth: 2, dealsLastMonth: 3,
    openValue: 1100000, openCount: 20, lateCount: 3,
    expected: 469150,
  },
  openByStage: [
    { key: 'new', count: 6, value: 214000, expected: 21400 },
    { key: 'qualified', count: 5, value: 268000, expected: 67000 },
    { key: 'proposal', count: 5, value: 331000, expected: 165500 },
    { key: 'negotiation', count: 4, value: 287000, expected: 215250 },
  ],
  funnel: [
    { key: 'new', count: 48, value: 2640000 },
    { key: 'qualified', count: 40, value: 2310000 },
    { key: 'proposal', count: 33, value: 1960000 },
    { key: 'negotiation', count: 25, value: 1520000 },
    { key: 'won', count: 19, value: 1086000 },
  ],
  followUps: [
    { text: 'Send revised proposal with phase 2 pricing', record: 'Clinic scheduling setup', kind: 'deal', due: '4 days overdue', overdue: true },
    { text: 'Call Priya about the seat count', record: 'Priya Raman', kind: 'contact', due: '2 days overdue', overdue: true },
    { text: 'Check legal has the contract', record: 'Annual subscription, 80 seats', kind: 'deal', due: 'Today', today: true },
    { text: 'Book the onboarding call', record: 'Marcus Bell', kind: 'contact', due: 'Mon, Dec 7' },
    { text: 'Ask for feedback on the demo', record: 'Analytics add-on', kind: 'deal', due: 'Tue, Dec 8' },
    { text: 'Send the renewal quote', record: 'Renewal and 10 extra seats', kind: 'deal', due: 'Wed, Dec 9' },
    { text: 'Confirm their decision date', record: 'Data platform migration', kind: 'deal', due: 'Fri, Dec 11' },
  ],
  recent: [
    { type: 'stage', text: 'Moved from Proposal to Negotiation', to: 'negotiation', record: 'Data platform migration', kind: 'deal', when: '2 hours ago' },
    { type: 'call', text: 'Went through the security questionnaire with Dana', record: 'Annual subscription, 80 seats', kind: 'deal', when: '3 hours ago' },
    { type: 'stage', text: 'Moved from Negotiation to Won', to: 'won', record: 'Training and onboarding', kind: 'deal', when: 'Yesterday' },
    { type: 'email', text: 'Sent the signed order form', record: 'Training and onboarding', kind: 'deal', when: 'Yesterday' },
    { type: 'note', text: 'Budget approved for Q1, waiting on procurement', record: 'Elena Ortiz', kind: 'contact', when: 'Yesterday' },
    { type: 'call', text: 'Intro call, interested in the analytics add-on', record: 'Analytics add-on', kind: 'deal', when: '2 days ago' },
    { type: 'stage', text: 'Moved from Qualified to Proposal', to: 'proposal', record: 'Support plan upgrade', kind: 'deal', when: '2 days ago' },
    { type: 'email', text: 'Shared a case study from a retail customer', record: 'Jonah Weiss', kind: 'contact', when: '3 days ago' },
    { type: 'stage', text: 'Moved from New to Qualified', to: 'qualified', record: 'Training package', kind: 'deal', when: '3 days ago' },
    { type: 'note', text: 'Asked for a pilot before committing', record: 'Pilot program', kind: 'deal', when: '4 days ago' },
  ],
  board: {
    new: [
      { name: 'Pilot program', org: 'Vela Biotech', value: 35000, close: 'Nov 28, 2026', late: 7 },
      { name: 'Analytics add-on', org: 'Brightwell Analytics', value: 24000, close: 'Jan 30, 2027' },
      { name: 'Implementation, phase 1', org: 'Calder Manufacturing', value: 62000, close: 'Mar 3, 2027' },
      { name: 'Annual subscription, 25 seats', org: 'Oakridge Dental Group', value: 30000, close: 'Feb 20, 2027' },
      { name: 'Starter subscription, 15 seats', org: 'Larkspur Academy', value: 18000, close: 'Feb 12, 2027' },
      { name: 'Data migration', org: 'Copperline Freight', value: 45000, close: 'Mar 18, 2027' },
    ],
    qualified: [
      { name: 'Warehouse rollout', org: 'Kestrel Logistics', value: 55000, close: 'Dec 2, 2026', late: 3 },
      { name: 'Training package', org: 'Summit Ridge Schools', value: 12000, close: 'Dec 18, 2026' },
      { name: 'Annual subscription, 60 seats', org: 'Meridian Credit Union', value: 72000, close: 'Jan 15, 2027' },
      { name: 'Reporting module', org: 'Tidewater Insurance', value: 41000, close: 'Jan 22, 2027' },
      { name: 'Implementation and data migration', org: 'Fieldstone Foods', value: 88000, close: 'Feb 5, 2027' },
    ],
    proposal: [
      { name: 'Clinic scheduling setup', org: 'Bluefin Health', value: 57000, close: 'Nov 23, 2026', late: 12 },
      { name: 'Renewal 2027', org: 'Brightwell Analytics', value: 48000, close: 'Dec 20, 2026' },
      { name: 'Enterprise subscription, 120 seats', org: 'Ironbridge Engineering', value: 126000, close: 'Dec 31, 2026' },
      { name: 'Store systems integration', org: 'Harbor & Pine Retail', value: 68000, close: 'Jan 8, 2027' },
      { name: 'Support plan upgrade', org: 'Granite Peak Outfitters', value: 32000, close: 'Jan 14, 2027' },
    ],
    negotiation: [
      { name: 'Renewal and 10 extra seats', org: 'Larkspur Academy', value: 33000, close: 'Dec 9, 2026' },
      { name: 'Data platform migration', org: 'Meridian Credit Union', value: 64000, close: 'Dec 11, 2026' },
      { name: 'Implementation, phase 2', org: 'Calder Manufacturing', value: 94000, close: 'Dec 15, 2026' },
      { name: 'Annual subscription, 80 seats', org: 'Tidewater Insurance', value: 96000, close: 'Dec 22, 2026' },
    ],
    won: [
      { name: 'Training and onboarding', org: 'Harbor & Pine Retail', value: 32000, close: 'Dec 4, 2026' },
      { name: 'Annual subscription, 45 seats', org: 'Oakridge Dental Group', value: 54000, close: 'Dec 3, 2026' },
      { name: 'Enterprise subscription, 100 seats', org: 'Kestrel Logistics', value: 112000, close: 'Nov 24, 2026' },
      { name: 'Implementation, phase 1', org: 'Vela Biotech', value: 58500, close: 'Nov 17, 2026' },
      { name: 'Renewal 2026', org: 'Summit Ridge Schools', value: 28000, close: 'Nov 6, 2026' },
      { name: 'Data migration', org: 'Tidewater Insurance', value: 74000, close: 'Oct 27, 2026' },
      { name: 'Reporting module', org: 'Fieldstone Foods', value: 48000, close: 'Oct 9, 2026' },
      { name: 'Annual subscription, 50 seats', org: 'Copperline Freight', value: 67000, close: 'Sep 18, 2026' },
    ],
    lost: [
      { name: 'Starter subscription, 10 seats', org: 'Granite Peak Outfitters', value: 22000, close: 'Dec 2, 2026' },
      { name: 'Support plan', org: 'Bluefin Health', value: 39000, close: 'Nov 20, 2026' },
      { name: 'Implementation and training', org: 'Ironbridge Engineering', value: 76000, close: 'Nov 12, 2026' },
      { name: 'Training package', org: 'Larkspur Academy', value: 18000, close: 'Oct 15, 2026' },
    ],
  },
};

/* ---------- Shared markup. Each mockup styles it in its own way. ---------- */

function sidebar(active) {
  const items = [
    ['dashboard', 'Dashboard', 'layout'],
    ['organizations', 'Organizations', 'building'],
    ['contacts', 'Contacts', 'users'],
    ['deals', 'Deals', 'dollar'],
    ['pipeline', 'Pipeline', 'kanban'],
  ];
  return `<nav class="side" aria-label="Main">
    <div class="brand"><span class="mark">${icon('check', 16)}</span><span class="word">Accountable</span></div>
    <ul>${items
      .map(([k, l, i]) => `<li><a href="#" class="${k === active ? 'on' : ''}"${k === active ? ' aria-current="page"' : ''}>${icon(i)}<span>${l}</span></a></li>`)
      .join('')}</ul>
  </nav>`;
}

function followUpsHtml() {
  const row = f => `<li class="fu${f.overdue ? ' over' : ''}${f.today ? ' today' : ''}">
      <span class="box" role="checkbox" aria-checked="false" aria-label="Mark done: ${f.text}" tabindex="0"></span>
      <div class="fu-body"><div class="fu-text">${f.text}</div>
        <a class="rec" href="#">${icon(f.kind === 'deal' ? 'dollar' : 'user', 14)}${f.record}</a></div>
      <div class="fu-due">${f.overdue ? icon('clock', 14) : ''}<span>${f.due}</span></div>
    </li>`;
  const over = DATA.followUps.filter(f => f.overdue), soon = DATA.followUps.filter(f => !f.overdue);
  return `<h3 class="fu-h">Overdue</h3><ul class="fu-list">${over.map(row).join('')}</ul>
          <h3 class="fu-h">Due in the next 7 days</h3><ul class="fu-list">${soon.map(row).join('')}</ul>`;
}

function recentHtml() {
  return `<ul class="recent">${DATA.recent
    .map(r => {
      const s = r.type === 'stage' ? stage(r.to) : null;
      return `<li class="act act-${r.type}"${s ? ` style="${stageVars(s)}"` : ''}>
        <span class="act-icon">${icon({ call: "phone", email: "mail" }[r.type] || r.type, 15)}</span>
        <div class="act-body"><div class="act-text">${r.text}</div>
          <div class="act-meta"><a class="rec" href="#">${r.record}</a><span class="when">${r.when}</span></div></div>
      </li>`;
    })
    .join('')}</ul>`;
}

function boardHtml() {
  return `<div class="board">${STAGES.map(s => {
    const cards = DATA.board[s.key];
    const open = s.key !== 'won' && s.key !== 'lost';
    const total = cards.reduce((a, c) => a + c.value, 0);
    const exp = total * s.prob / 100;
    return `<section class="col${open ? "" : " closed"}" data-stage="${s.key}" style="${stageVars(s)}" aria-label="${s.name}">
      <header class="col-h">
        <div class="col-title"><span class="dot"></span><h3>${s.name}</h3><span class="count">${cards.length}</span></div>
        <div class="col-sum"><span class="col-val">${money(total)}</span>
          <span class="col-exp">${open ? 'Expected ' + money(exp) : 'Closed in the last 90 days'}</span></div>
      </header>
      <button class="add" type="button">${icon('plus', 14)}Add deal</button>
      <ol class="cards">${cards
        .map(c => `<li class="card${c.late ? ' is-late' : ''}" tabindex="0">
          <a class="card-name" href="#">${c.name}</a>
          <div class="card-org">${c.org}</div>
          <div class="card-val">${money(c.value)}</div>
          <div class="card-date">${open ? 'Closes' : s.name} <span>${c.close}</span></div>
          ${c.late ? `<div class="late"><span class="late-badge">Late</span><span class="late-days">${c.late} days late</span></div>` : ''}
        </li>`)
        .join('')}</ol>
      ${open ? '' : `<a class="see-all" href="#">See all ${s.name.toLowerCase()} deals</a>`}
    </section>`;
  }).join('')}</div>`;
}

/* ---------- Charts, drawn as inline SVG at the size of their container. ---------- */

function lineChart(el, o) {
  const W = el.clientWidth, H = o.height;
  const m = Object.assign({ top: 30, right: 24, bottom: 30, left: 56 }, o.margin || {});
  const iw = W - m.left - m.right, ih = H - m.top - m.bottom, n = o.values.length;
  const x = i => m.left + (iw * i) / (n - 1);
  const y = v => m.top + ih - (ih * v) / o.max;
  const path = p => p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join('');
  const pts = o.values.map((v, i) => [x(i), y(v)]);
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.label}">`;
  o.ticks.forEach(t => {
    s += `<line x1="${m.left}" x2="${W - m.right}" y1="${y(t)}" y2="${y(t)}" class="grid"/>`;
    s += `<text x="${m.left - 12}" y="${y(t) + 4}" text-anchor="end" class="tick">${o.tickFormat(t)}</text>`;
  });
  o.labels.forEach((l, i) => (s += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="tick">${l}</text>`));
  if (o.fill) s += `<path d="${path(pts)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z" fill="${o.fill}"/>`;
  s += `<path d="${path(pts.slice(0, n - 1))}" fill="none" stroke="${o.stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += `<path d="${path(pts.slice(n - 2))}" fill="none" stroke="${o.stroke}" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>`;
  pts.forEach((p, i) => {
    const partial = i === n - 1;
    s += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${partial ? o.surface : o.stroke}" stroke="${partial ? o.stroke : o.surface}" stroke-width="2"/>`;
  });
  (o.notes || []).forEach(nt => {
    const [px, py] = pts[nt.i];
    const end = nt.i === n - 1;
    s += `<text x="${end ? px + 6 : px}" y="${end ? py + 24 : py - 14}" text-anchor="${end ? "end" : "middle"}" class="note">${nt.text}</text>`;
  });
  el.innerHTML = s + '</svg>';
}

function roundTop(x, y, w, h, r) {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function barChart(el, o) {
  const W = el.clientWidth, H = o.height;
  const m = Object.assign({ top: 16, right: 12, bottom: 30, left: 32 }, o.margin || {});
  const iw = W - m.left - m.right, ih = H - m.top - m.bottom, n = o.labels.length, k = o.series.length;
  const band = iw / n, gap = 2, bw = Math.min(o.barWidth || 14, (band * 0.72 - gap * (k - 1)) / k);
  const y = v => m.top + ih - (ih * v) / o.max;
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.label}">`;
  o.ticks.forEach(t => {
    s += `<line x1="${m.left}" x2="${W - m.right}" y1="${y(t)}" y2="${y(t)}" class="grid"/>`;
    s += `<text x="${m.left - 10}" y="${y(t) + 4}" text-anchor="end" class="tick">${t}</text>`;
  });
  o.labels.forEach((l, i) => {
    const cx = m.left + band * i + band / 2;
    s += `<text x="${cx}" y="${H - 8}" text-anchor="middle" class="tick">${l}</text>`;
    const gx = cx - (bw * k + gap * (k - 1)) / 2;
    o.series.forEach((se, j) => {
      const v = se.values[i];
      if (v) s += `<path d="${roundTop(gx + j * (bw + gap), y(v), bw, y(0) - y(v), 4)}" fill="${se.color}"/>`;
    });
  });
  el.innerHTML = s + '</svg>';
}
