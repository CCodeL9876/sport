// Mein Sport: die Partien aller Teams (Liste nach Tagen, Kalender) und die Seite eines Teams. Nur Darstellung; Daten, Spoilerschutz und
// Navigation stehen in meinsport.js. «h» bündelt dessen Helfer: esc, crest, hidden, gkey, favSide, dayKey, hhmm, tvText, rankOf, kitsOf
import { injury, photoUrl, spaced, comma } from '../fussball/seiten.js';

const DAY = 864e5;
const fmt = (o) => { const f = new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', ...o }); return (key) => f.format(new Date(`${key}T12:00:00Z`)); };
const long = fmt({ weekday: 'long', day: 'numeric', month: 'long' }), short = fmt({ weekday: 'short', day: 'numeric', month: 'numeric' }), monthName = fmt({ month: 'long', year: 'numeric' });
function dayTitle(h, key) {
  const now = Date.now(), name = { [h.dayKey(now)]: 'Heute', [h.dayKey(now + DAY)]: 'Morgen', [h.dayKey(now - DAY)]: 'Gestern' }[key];
  return `${name ? `${name}, ` : ''}${long(key)}`;
}
const hard = (d) => (d <= 2 ? ['leicht', 'ok'] : d === 3 ? ['mittel', 'md'] : ['schwer', 'no']);
const resOf = (us, them) => (us > them ? ['w', 'Sieg', 'S'] : us < them ? ['l', 'Niederlage', 'N'] : ['d', 'Unentschieden', 'U']);

// Eine Partie als Zeile; Resultate mit Spoilerschutz erst nach dem Antippen
export function line(h, g) {
  const [fh, fa] = h.favSide(g), open = g.hs != null && g.st !== 'pre', hid = h.hidden(g);
  const side = (home) => `<span class="mp-sd${(home ? fh : fa) ? ' me' : ''}">${h.crest(home ? g.hl : g.al, '', home ? g.hab : g.aab)}<span>${h.esc(home ? g.h : g.a)}</span></span>`;
  const two = `<span class="mp-sds">${side(true)}${side(false)}</span>`;
  if (hid) return `<div class="mp-g">${two}<button type="button" class="mp-show" data-act="reveal" data-k="${h.esc(h.gkey(g))}" aria-label="${h.esc(`Resultat von ${g.h} gegen ${g.a} zeigen`)}">Resultat zeigen</button></div>`;
  const score = open ? `<span class="mp-sc num"><b>${h.esc(g.hs)}</b><b>${h.esc(g.as)}</b></span>` : '';
  const facts = g.st === 'pre' ? [g.lg, h.tvText(g)] : [g.lg, g.st === 'live' ? '' : fh && fa ? 'Zwei deiner Teams' : fh || fa ? resOf(fh ? g.hs : g.as, fh ? g.as : g.hs)[1] : ''];
  return `<a class="mp-g" href="${h.esc(g.href)}">${g.st === 'ft' ? '' : `<span class="mp-t num${g.st === 'live' ? ' on' : ''}">${g.st === 'live' ? 'live' : h.hhmm(g.at)}</span>`}${two}<small>${facts.filter(Boolean).map(h.esc).join('<br>')}</small>${score}</a>`;
}
function day(h, key, list) {
  const n = list.reduce((s, g) => s + h.favSide(g).filter(Boolean).length, 0);
  return `<section class="mp-day"><h3>${dayTitle(h, key)}${n > 1 ? `<small>${n} deiner Teams</small>` : ''}</h3><div class="mp-box">${list.map((g) => line(h, g)).join('')}</div></section>`;
}
const byDay = (h, list) => { const m = new Map(); for (const g of list) { const k = h.dayKey(g.at); if (!m.has(k)) m.set(k, []); m.get(k).push(g); } return m; };
export function days(h, list, max, empty) {
  const m = [...byDay(h, list)];
  if (!m.length) return `<p class="ms-note">${empty}</p>`;
  return m.slice(0, max).map(([k, l]) => day(h, k, l)).join('') + (m.length > max ? '<button type="button" class="mp-more" data-act="more-days">Weitere Spieltage zeigen</button>' : '');
}

// Das nächste Spiel gross, in den Farben beider Teams
const leftText = (at) => { const m = Math.ceil((at - Date.now()) / 60000); return m <= 0 ? 'Beginnt gleich' : m < 60 ? `in ${m} Min.` : m < 24 * 60 ? `in ${Math.floor(m / 60)} Std. ${m % 60} Min.` : ''; };
export function nextBox(h, g) {
  const kt = h.kitsOf(g), rk = (home) => h.rankOf(g, home), when = h.whenText(g.at), left = leftText(g.at), tv = h.tvText(g);
  const half = (home) => `<span class="mp-half" style="${home ? kt.h : kt.a}">${h.crest(home ? g.hl : g.al, 'xl', home ? g.hab : g.aab)}<b>${h.esc(home ? g.h : g.a)}</b><small>${rk(home) ? `${h.esc(rk(home).rank)}. Platz` : ''}</small></span>`;
  return `<a class="mp-next" href="${h.esc(g.href)}" style="${kt.both}" aria-label="${h.esc(`${when}: ${g.h} gegen ${g.a}, ${g.lg}`)}">${half(true)}${half(false)}
    <span class="mp-when"><b class="num">${h.esc(when)}</b><small>${[left, g.lg].filter(Boolean).map(h.esc).join(', ')}</small>${tv ? `<small>${h.esc(tv)}</small>` : ''}</span></a>`;
}

// Kalender: ein Monat, pro Spieltag die Wappen deiner Teams; st = { month, day }
const addDays = (key, n) => new Date(Date.parse(`${key}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const addMonths = (m, n) => { const [y, k] = m.split('-').map(Number); return new Date(Date.UTC(y, k - 1 + n, 15)).toISOString().slice(0, 7); };
export function calendar(h, list, st) {
  const m = byDay(h, list), today = h.dayKey(Date.now()), keys = [...m.keys()].sort();
  if (!keys.length) return '<p class="ms-note">Im Moment ist kein Spiel bekannt.</p>';
  const month = st.month || today.slice(0, 7), inMonth = keys.filter((k) => k.startsWith(month));
  const sel = m.has(st.day) && st.day.startsWith(month) ? st.day : inMonth.find((k) => k >= today) || inMonth[0] || '';
  const first = `${month}-01`, lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7, size = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
  const cell = (key) => {
    const l = m.get(key), n = Number(key.slice(8)), cls = `${key === today ? ' now' : ''}${key.startsWith(month) ? '' : ' off'}`;
    if (!l) return `<span class="mp-cd${cls}"><i class="num">${n}</i></span>`;
    const logos = l.flatMap((g) => h.favSide(g).map((f, i) => (f ? h.crest(i ? g.al : g.hl, '', i ? g.aab : g.hab) : ''))).filter(Boolean);
    return `<button type="button" class="mp-cd has${cls}" data-act="cal-day" data-d="${key}" aria-pressed="${key === sel}" aria-label="${h.esc(`${long(key)}, ${l.length} ${l.length === 1 ? 'Spiel' : 'Spiele'}`)}"><i class="num">${n}</i><span>${logos.slice(0, logos.length > 4 ? 3 : 4).join('')}${logos.length > 4 ? `<em>+${logos.length - 3}</em>` : ''}</span></button>`;
  };
  const cells = Array.from({ length: Math.ceil((lead + size) / 7) * 7 }, (_, i) => cell(addDays(first, i - lead))).join('');
  const nav = (n, txt, path) => { const to = addMonths(month, n), ok = n < 0 ? keys[0].slice(0, 7) <= to : keys.at(-1).slice(0, 7) >= to; return `<button type="button" data-act="cal-month" data-m="${to}" aria-label="${txt}"${ok ? '' : ' disabled'}><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`; };
  return `<div class="mp-cal"><div class="mp-mo">${nav(-1, 'Vorheriger Monat', 'M15 5l-7 7 7 7')}<h3>${monthName(first)}</h3>${nav(1, 'Nächster Monat', 'M9 5l7 7-7 7')}</div>
    <div class="mp-kal">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((x) => `<small aria-hidden="true">${x}</small>`).join('')}${cells}</div></div>${sel ? day(h, sel, m.get(sel)) : '<p class="ms-note">In diesem Monat spielt keines deiner Teams.</p>'}`;
}

// ---------- Seite eines Teams ----------
// t: { name, logo, ab, kit, sport, mine (alle Partien), href, hrefText }, pl: Antwort von ?fbteam=, top: beste Werfer der EuroLeague
export function teamPage(h, t, { pl, top, heroes }) {
  const home = (g) => t.is(g, true), now = Date.now();
  const done = t.mine.filter((g) => g.st === 'ft' && g.hs != null), next = t.mine.filter((g) => g.st === 'pre' && g.at > now);
  const us = (g) => (home(g) ? g.hs : g.as), them = (g) => (home(g) ? g.as : g.hs), opp = (g) => (home(g) ? g.a : g.h), oppLogo = (g, c = '') => h.crest(home(g) ? g.al : g.hl, c, home(g) ? g.aab : g.hab);
  const ref = done.at(-1) || next[0], rank = ref ? h.rankOf(ref, home(ref)) : null;
  const form = done.slice(-5).map((g) => { if (h.hidden(g)) return '<i class="q" aria-label="Resultat verdeckt">?</i>'; const [c, w, s] = resOf(us(g), them(g)); return `<i class="${c}" title="${h.esc(`${w} ${us(g)}:${them(g)} ${home(g) ? 'gegen' : 'bei'} ${opp(g)}`)}">${s}</i>`; }).join('');
  const head = `<div class="mp-th">${h.crest(t.logo, 'lg', t.ab)}<div><h2>${h.esc(t.name)}</h2><p>${h.esc(t.lg)}${rank?.rec ? `, ${h.esc(rank.rec)}` : ''}</p></div>${rank ? `<strong class="num" aria-label="${h.esc(rank.rank)}. Platz">${h.esc(rank.rank)}.</strong>` : ''}${form ? `<div class="mp-form" role="group" aria-label="Letzte Spiele, neustes rechts">${form}</div>` : ''}</div>`;
  const level = (g) => { const r = h.rankOf(g, !home(g)); return g.diff ? `<em class="mp-lv ${hard(g.diff)[1]}">${hard(g.diff)[0]}</em>` : r ? `<em class="mp-lv">${h.esc(r.rank)}. Platz</em>` : ''; };
  const nx = next.find((g) => !heroes.has(h.gkey(g))), nextHtml = nx ? `<a class="mp-nx" href="${h.esc(nx.href)}"><small>${h.esc([h.whenText(nx.at), home(nx) ? 'zu Hause' : 'auswärts', h.tvText(nx)].filter(Boolean).join(', '))}</small>${oppLogo(nx)}<b>${h.esc(opp(nx))}</b>${level(nx)}</a>` : heroes.size ? '' : '<p class="ms-note">Im Moment ist kein nächstes Spiel bekannt.</p>';
  const last = done.at(-1), lastHtml = last && !heroes.has(h.gkey(last)) ? `<h3>Letztes Spiel</h3>${line(h, last)}` : '';
  // Beste Spieler: Premier League aus ?fbteam=, EuroLeague aus den Saisonwerten
  let stars = [];
  const squad = pl?.squad || [], by = (x) => squad.find((p) => p.code === x?.code);
  if (pl) stars = [['g', 'Tore'], ['a', 'Vorlagen'], ['form', 'Form']].map(([k, txt]) => { const x = pl.top?.[k], p = by(x); return p && { img: photoUrl(p.code), n: spaced(p.n), v: String(x.v).replace('.', ','), txt, href: `fussball/?spieler=${Number(p.code)}` }; }).filter(Boolean);
  else if (top) stars = top.map((p) => ({ img: p.img, n: p.name, v: comma(p.pts, 1), txt: 'Punkte pro Spiel', href: t.href }));
  const starHtml = stars.length ? `<h3>Beste Spieler</h3><div class="mp-tri">${stars.map((s) => `<a class="mp-star" href="${h.esc(s.href)}">${s.img ? `<img class="mp-ph" src="${h.esc(s.img)}" alt="" loading="lazy">` : ''}<b class="num">${h.esc(s.v)}</b><span>${h.esc(s.n)}</span><small>${h.esc(s.txt)}</small></a>`).join('')}</div>` : '';
  const hurt = squad.map((p) => ({ p, i: injury(p) })).filter((x) => x.i).sort((a, b) => b.p.min - a.p.min);
  const names = (l, chance) => l.map(({ p, i }) => `${h.esc(spaced(p.n))}${chance ? `&nbsp;${h.esc(i.when).replace(' ', '&nbsp;')}` : ''}`).join(', ');
  const out = hurt.filter((x) => x.i.level === 'no'), maybe = hurt.filter((x) => x.i.level !== 'no');
  const hurtHtml = hurt.length ? `<h3>Ausfälle</h3><dl class="mp-out">${out.length ? `<div class="no"><dt>Fehlen</dt><dd>${names(out)}</dd></div>` : ''}${maybe.length ? `<div class="md"><dt>Fraglich, mit Chance auf Einsatz</dt><dd>${names(maybe, true)}</dd></div>` : ''}</dl>` : '';
  const more = next.filter((g) => g !== nx && !heroes.has(h.gkey(g))).slice(0, 3);
  const moreHtml = more.length ? `<h3>Danach</h3><div class="mp-tri">${more.map((g) => `<a class="mp-star" href="${h.esc(g.href)}">${oppLogo(g, 'lg')}<span>${h.esc(opp(g))}</span><small>${h.esc(short(h.dayKey(g.at)))}<br>${home(g) ? 'zu Hause' : 'auswärts'}</small>${level(g)}</a>`).join('')}</div>` : '';
  const x = pl?.xg, df = x ? Math.round(x.gf - x.xf) : 0, max = x ? Math.max(x.gf, x.xf, 1) : 1;
  const luck = x?.n ? `<h3>${df < 0 ? `${-df} ${df === -1 ? 'Tor' : 'Tore'} weniger als erwartet` : df > 0 ? `${df} ${df === 1 ? 'Tor' : 'Tore'} mehr als erwartet` : 'So viele Tore wie erwartet'}</h3><p class="mp-luck">${h.esc(x.gf)} geschossen, nach den Chancen wären es ${comma(x.xf, 1)}.</p><div class="mp-bar" aria-hidden="true"><i style="width:${(x.gf / max * 100).toFixed(1)}%"></i><u style="left:${(x.xf / max * 100).toFixed(1)}%"></u></div>` : '';
  return `<section class="mp-team" style="${t.kit}" aria-label="${h.esc(t.name)}">${head}<div class="mp-tb"><div>${nextHtml}${lastHtml}${moreHtml}</div><div>${starHtml}${hurtHtml}${luck}</div></div>${t.href ? `<a class="mp-more" href="${h.esc(t.href)}">${h.esc(t.hrefText)}</a>` : ''}</section>`;
}
