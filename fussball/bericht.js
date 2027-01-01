// Spielbericht (zurzeit Premier League): eigene Seite über der Spielliste mit Verlauf, Chancen (xG), besten Spielern, Statistik und Aufstellung.
// Hier steht nur die Darstellung; Laden, Öffnen und Schliessen liegen in fussball.js. Daten: ?fbreport= (siehe supabase/functions/fussball).
// Weitere Ligen: REPORT hier und REPORT_LEAGUES in der Funktion ergänzen.
import { kitOfName, pair, readable } from '../teamfarben.js';

const REPORT = new Set(['pl']);
export const hasReport = (m) => REPORT.has(m.l) && ['live', 'ht', 'ft'].includes(m.st);

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PHOTO = (code) => `https://resources.premierleague.com/premierleague25/photos/players/110x140/${code}.png`;
const comma = (x) => Number(x).toFixed(2).replace('.', ',');
const spaced = (n) => String(n).replace(/\.(?=[^\s.])/, '. '); // FPL schreibt «B.Fernandes»
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// «45+8» → [45, 8]; unbekannt → null
const minuteOf = (v) => { const x = /^(\d+)(?:\+(\d+))?/.exec(String(v ?? '')); return x ? [Number(x[1]), Number(x[2] || 0)] : null; };
// Helle Schrift- und Vereinsfarben (z. B. Gelb auf Blau) als Fläche mit weisser Schrift, wie beim Spiel des Tages
const deep = (k) => (k[1] === '#ffffff' || k[1] === '#111111' || k[0].startsWith('#1') ? k : [k[1], '#ffffff']);

// Tore in Reihenfolge mit laufendem Stand; null, wenn sie nicht zum Spielstand passen
export function goalLine(m, goals) {
  if (!goals || goals.length !== (m.hs ?? 0) + (m.as ?? 0) || goals.filter((g) => g.s === 1).length !== (m.hs ?? 0)) return null;
  const list = goals.map((g, i) => ({ ...g, t: minuteOf(g.m), i }));
  const known = list.every((g) => g.t);
  if (known) list.sort((a, b) => a.t[0] - b.t[0] || a.t[1] - b.t[1] || a.i - b.i);
  let h = 0, a = 0;
  for (const g of list) { if (g.s === 1) h++; else a++; g.h = h; g.a = a; }
  return { list, known };
}
// Eine Zeile zum Spiel: laufend die Minute, danach das Auffälligste (Wende, spätes Tor), sonst der Halbzeitstand
export function storyLine(m, line) {
  if (m.st === 'ht') return 'Halbzeit';
  if (m.st === 'live') return m.min ? `${m.min}. Minute` : 'Läuft';
  const half = m.ht ? `Halbzeit ${m.ht}` : 'Schluss';
  if (!line?.known || !line.list.length) return half;
  const { list } = line, dir = Math.sign(m.hs - m.as);
  const view = (x, s) => (s > 0 ? `${x.h}:${x.a}` : `${x.a}:${x.h}`);
  const worst = (s) => list.reduce((w, x) => ((x.h - x.a) * s < (w ? (w.h - w.a) * s : 0) ? x : w), null);
  const end = { h: m.hs, a: m.as };
  if (dir) {
    const w = worst(dir);
    if (w) return `Aus ${view(w, dir)} wird ${view(end, dir)}`;
    // Siegtor: das Tor, seit dem der Sieger ohne Unterbruch führt
    const k = list.findLastIndex((x) => (x.h - x.a) * dir <= 0), win = list[k + 1];
    if (k >= 0 && win?.t[0] >= 80) return `Siegtor in der ${win.m}. Minute`;
    if (list.length === 1 && win?.t[0] >= 80) return `Siegtor in der ${win.m}. Minute`;
    return half;
  }
  for (const s of [1, -1]) { const w = worst(s); if (w && (w.a - w.h) * s >= 2) return `Aus ${view(w, s)} wird ${view(end, s)}`; }
  const last = list.at(-1);
  return last.t[0] >= 80 ? `Ausgleich in der ${last.m}. Minute` : half;
}
// Was die Chancen sagen: wer besser war und wer auffällig viel oder wenig daraus gemacht hat
export function xgText(m, xg) {
  const d = xg[0] - xg[1], even = Math.abs(d) < 0.4, better = d > 0 ? m.h : m.a, won = Math.sign(m.hs - m.as) === Math.sign(d);
  const [who, more] = [[m.h, m.hs - xg[0]], [m.a, m.as - xg[1]]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  const use = more >= 1.2 ? 'nutzte sie ungewöhnlich gut' : more <= -1.2 ? 'machte zu wenig daraus' : '';
  const lead = even ? 'Die Chancen waren ausgeglichen' : `${better} hatte ${Math.abs(d) >= 1 ? 'klar ' : ''}die besseren Chancen`;
  let rest = use ? `. ${who} ${use}` : '';
  if (!even && use && who === better) rest = more > 0 ? ` und ${use}` : ', machte aber zu wenig daraus';
  else if (!even && !use && m.st === 'ft' && !won) rest = m.hs === m.as ? ', gewann aber nicht' : ', verlor aber';
  return `So viele Tore wären nach den Chancen zu erwarten gewesen. ${lead}${rest}.`;
}

function chartHtml(m, line, red) {
  const over = m.st === 'ft', now = over ? 90 : m.st === 'ht' ? 45 : Math.min(90, minuteOf(m.min)?.[0] ?? 90);
  const lead = line.list.map((g) => g.h - g.a), up = Math.max(0, ...lead), down = Math.max(0, ...lead.map((x) => -x));
  const step = Math.min(18, 96 / Math.max(1, up + down)), cards = red.filter((r) => r.m != null && r.m <= now).sort((a, b) => a.m - b.m);
  const top = Math.max(up * step, 10) + 6 + cards.length * 18, H = Math.round(top + Math.max(down * step, 10) + 4);
  const X = (t) => Math.min(t, now) / 90 * 100, Y = (d) => (top - d * step).toFixed(1);
  let d = `M0 ${Y(0)}`;
  line.list.forEach((g, i) => { d += `H${X(g.t[0]).toFixed(2)}V${Y(lead[i])}`; });
  d += `H${X(now).toFixed(2)}V${Y(0)}Z`;
  const label = `Torvorsprung im Spielverlauf: ${line.list.map((g) => `${g.m}. Minute ${g.h}:${g.a}`).join(', ')}`;
  const card = (r, i) => { const x = X(r.m), left = x > 50; return `<span class="rp-red${left ? ' l' : ''}" style="${left ? `right:${(100 - x).toFixed(1)}%` : `left:${x.toFixed(1)}%`};top:${i * 18}px"><i></i>Rot ${esc(r.n)}</span><u style="left:${x.toFixed(1)}%;top:${i * 18 + 4}px;height:${(top - i * 18 - 4).toFixed(1)}px"></u>`; };
  return `<div class="rp-chart" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
      <clipPath id="rpUp"><rect width="100" height="${Y(0)}"/></clipPath><clipPath id="rpDn"><rect y="${Y(0)}" width="100" height="${H}"/></clipPath>
      <path class="hf" d="M50 ${cards.length * 18}V${H}"/><path d="${d}" fill="var(--rh)" clip-path="url(#rpUp)"/><path d="${d}" fill="var(--ra)" clip-path="url(#rpDn)"/><path class="z" d="M0 ${Y(0)}H100"/></svg>${cards.map(card).join('')}</div>
    <p class="rp-axis"><span>Anpfiff</span><span>${m.ht ? `Halbzeit ${esc(m.ht)}` : 'Halbzeit'}</span><span>${over ? `Ende ${m.hs}:${m.as}` : '90\''}</span></p>`;
}
function courseHtml(m, line, goals, rep, exact) {
  const red = rep?.red || [], sum = (m.hs ?? 0) + (m.as ?? 0);
  // Ohne genaue Minuten (Datenquelle noch nicht nachgeführt) kein Verlauf, nur die Liste
  const chart = line?.list.length && line.known && exact ? chartHtml(m, line, red) : '';
  const reds = chart ? red.filter((r) => r.m == null) : red;
  const list = line?.list || goals || [], timed = exact && line?.known; // ohne Minuten stimmt auch die Reihenfolge nicht: keinen Zwischenstand zeigen
  const goal = (g) => `<li class="${g.s === 1 ? 'h' : 'a'}">${exact ? `<span>${g.m ? `${esc(g.m)}'` : ''}</span>` : ''}<button type="button" data-act="fb-goal" data-mid="${esc(m.id)}" data-name="${esc(g.n)}">${esc(spaced(g.n).replace(/ \(Pen\.\)/, ', Penalty').replace(/ \(Eigentor\)/, ', Eigentor'))}</button>${timed ? `<b>${g.h}:${g.a}</b>` : ''}</li>`;
  return card('Spielverlauf', `${chart}${list.length ? `<ol class="rp-goals${exact ? '' : ' plain'}">${list.map(goal).join('')}</ol>` : `<p class="rp-note">${sum ? 'Noch keine Angaben zu den Torschützen.' : m.st === 'ft' ? 'Keine Tore in diesem Spiel.' : 'Noch keine Tore.'}</p>`}
    ${reds.length ? `<p class="rp-note">${reds.map((r) => `Rot: ${esc(r.n)}${r.m != null ? `, ${r.m}. Minute` : ''}`).join('<br>')}</p>` : ''}`);
}
const card = (title, body, sub = '') => `<section class="rp-card"><h3>${title}${sub ? `<small>${sub}</small>` : ''}</h3>${body}</section>`;
function bestHtml(m, rep, logo) {
  const facts = (p) => [p.g ? count(p.g, 'Tor', 'Tore') : '', p.a ? count(p.a, 'Vorlage', 'Vorlagen') : '', !p.g && p.pos === 1 && p.sv ? count(p.sv, 'Parade', 'Paraden') : '',
    !p.g && !p.a && p.pos <= 2 && (p.s === 1 ? m.as : m.hs) === 0 ? 'ohne Gegentor' : '', p.pos !== 1 && p.g + p.a < 2 && p.rec >= 5 ? `${p.rec} Ballgewinne` : '', `${p.min} Min.`].filter(Boolean).slice(0, 3).join(', ');
  return card('Beste Spieler', `<ul class="rp-best">${rep.best.map((p) => { const name = spaced(p.n);
    return `<li><span class="rp-ph${p.code ? ' photo' : ''}"><b>${esc(name.replace(/^.*\. /, '').slice(0, 1))}</b>${p.code ? `<img class="ph" src="${PHOTO(Number(p.code))}" alt="" loading="lazy">` : ''}</span><span class="rp-who"><b>${esc(name)}</b><small>${logo(p.s === 1 ? m.hl : m.al)}${esc(facts(p))}</small></span><em>${Number(p.p)}</em></li>`; }).join('')}</ul>`, 'Punkte der Spielwertung');
}
const bar = (name, a, b, u = '') => { const t = a + b; return `<div class="rp-bar"><p><b>${a}${u}</b><span>${name}</span><b>${b}${u}</b></p><div><i style="width:${t ? (a / t * 100).toFixed(1) : 50}%"></i></div></div>`; };
function statCard(m, st, ref) {
  const rows = [['Ballbesitz', 'poss', ' %'], ['Schüsse', 'shots'], ['Schüsse aufs Tor', 'on'], ['Eckbälle', 'corners'], ['Fouls', 'fouls']]
    .filter(([, k]) => st?.home?.[k] != null && st?.away?.[k] != null).map(([n, k, u]) => bar(n, Number(st.home[k]), Number(st.away[k]), u)).join('');
  return rows || ref ? card('Statistik', `${rows}${ref ? `<p class="rp-note">Schiedsrichter: ${esc(ref)}</p>` : ''}`) : '';
}

// m = Spiel, rep = Antwort von ?fbreport= (null = lädt, { available: false } = nicht da), goals = Tore aus der Übersicht (Ersatz),
// stats = Teamstatistik, tab = gewählter Reiter, bg = Kartenfarbe (für lesbare Teamfarben), logo = Wappen, lineup/statsBody = fertige Reiter
export function reportHtml({ m, rep, goals, stats, tab, bg, logo, lineup, statsBody }) {
  const [h, a] = pair(deep(kitOfName(m.h)), deep(kitOfName(m.a)));
  const ink = (k) => readable(k[2] || (k[0] === '#ffffff' ? k[1] : k[0]), bg);
  const list = rep?.goals || goals, exact = rep?.goals ? rep.exact !== false : m.st !== 'ft', line = goalLine(m, list);
  const done = m.hs != null && m.as != null;
  const side = (k, n, u) => `<div class="rp-side" style="background:${k[0]};color:${k[1]}">${logo(u)}<b>${esc(n)}</b></div>`;
  const round = m.round ? (/^\d+$/.test(m.round) ? `${m.round}. Spieltag` : m.round) : '';
  const wait = '<p class="rp-note">Lade …</p>';
  let body;
  if (tab === 'lineup') body = lineup;
  else if (tab === 'stats') body = `<section class="rp-card">${statsBody}</section>`;
  else {
    const xg = rep?.xg;
    body = `<div class="rp-cols"><div>${courseHtml(m, line, list, rep, exact && done)}
      ${!rep ? card('Chancen (xG)', wait) : xg ? card('Chancen (xG)', `<div class="rp-xg"><b>${comma(xg[0])}</b><div><i style="width:${xg[0] + xg[1] ? (xg[0] / (xg[0] + xg[1]) * 100).toFixed(1) : 50}%"></i></div><b>${comma(xg[1])}</b></div><p class="rp-note">${esc(xgText(m, xg))}</p>`) : ''}</div>
      <div>${!rep ? card('Beste Spieler', wait) : rep.best?.length ? bestHtml(m, rep, logo) : ''}${statCard(m, stats?.available ? stats : rep?.st, rep?.ref)}</div></div>
      ${rep?.available ? `<p class="rp-src">Quellen: Fantasy Premier League, Big Balls${rep.ref || rep.xgSrc === 'football-data.co.uk' ? ', football-data.co.uk' : ''}</p>` : ''}`;
  }
  return `<div class="rp-in" style="--rh:${ink(h)};--ra:${ink(a)}">
    <div class="rp-top"><button type="button" class="rp-back" data-act="rep-close" aria-label="Zurück zu den Spielen"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h2 id="repTitle">Premier League${round ? `, ${esc(round)}` : ''}</h2></div>
    <div class="rp-box">${side(h, m.h, m.hl)}<div class="rp-score" role="img" aria-label="${done ? `${m.hs} zu ${m.as}` : 'Spielstand folgt'}"><b style="color:${h[1]}">${done ? m.hs : '–'}</b><b style="color:${a[1]}">${done ? m.as : '–'}</b></div>${side(a, m.a, m.al)}<p class="rp-story${m.st === 'ft' ? '' : ' live'}">${esc(storyLine(m, exact ? line : null))}</p></div>
    <div class="fb-seg rp-tabs" role="tablist">${[['report', 'Bericht'], ['stats', 'Statistik'], ['lineup', 'Aufstellung']].map(([k, t]) => `<button type="button" role="tab" data-act="rep-tab" data-tab="${k}" aria-selected="${k === tab}">${t}</button>`).join('')}</div>
    <div class="rp-body" role="tabpanel">${body}</div></div>`;
}
