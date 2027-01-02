// Die Partien aller Teams (Liste nach Tagen, Kalender), die Team-Leiste und die Ansicht eines Teams. Nur Darstellung; Daten, Spoilerschutz und
// Navigation stehen in meinsport.js. Leiste und Teamansicht braucht auch «Meine» im Fussball (fussball/fussball.js).
// «h» bündelt die Helfer der Seite: esc, crest, hidden, gkey, favSide, dayKey, hhmm, whenText, tvText, rankOf, kitsOf, fb (Pfad zum Fussball)
import { esc, injury, photoUrl, spaced, comma, hard, deep } from '../fussball/seiten.js';
import { kitCss, plainName } from '../teamfarben.js';

const DAY = 864e5;
export const zone = (d, o) => Object.fromEntries(new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', ...o }).formatToParts(d).map((p) => [p.type, p.value]));
export const dayKey = (ms) => { const o = zone(new Date(ms), { year: 'numeric', month: '2-digit', day: '2-digit' }); return `${o.year}-${o.month}-${o.day}`; };
export const hhmm = (ms) => { const o = zone(new Date(ms), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); return `${o.hour}:${o.minute}`; };
export function whenText(ms) {
  const d = dayKey(ms), now = Date.now();
  if (d === dayKey(now)) return `Heute ${hhmm(ms)}`;
  if (d === dayKey(now + 864e5)) return `Morgen ${hhmm(ms)}`;
  const w = zone(new Date(ms), { weekday: 'short' }).weekday?.replace('.', '') || '';
  return ms - now < 6 * 864e5 ? `${w} ${hhmm(ms)}` : `${w} ${Number(d.slice(8))}.${Number(d.slice(5, 7))}. ${hhmm(ms)}`;
}
function whenShort(at) {
  const d = dayKey(at), now = Date.now(), o = zone(new Date(at), { weekday: 'short' });
  return d === dayKey(now) ? hhmm(at) : d === dayKey(now + 864e5) ? 'Morgen' : at - now < 6.5 * 864e5 ? (o.weekday || '').replace('.', '') : `${Number(d.slice(8))}.${Number(d.slice(5, 7))}.`;
}

export const crest = (u, cls = '', ab = '') => (u ? `<img class="ms-logo ${cls}" src="${esc(u)}" alt="" loading="lazy">` : `<span class="ms-logo none${ab ? ' ab' : ''} ${cls}" aria-hidden="true">${esc(ab)}</span>`);

// ---------- Team-Leiste ----------
const ico = (d) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ALL_ICON = ico('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 2.8V7M16 2.8V7"/>');
export const ADD_ICON = ico('<path d="M12 5v14M5 12h14"/>');
// Werte eines Teams aus seinen Partien; is(g, home): ist es das Heim- bzw. Gastteam?
export function teamInfo({ sport, key, is, fallback, kit }, all) {
  const mine = all.filter((g) => g.sport === sport && (is(g, true) || is(g, false))), g0 = mine.find((g) => g.l !== 'ucl') || mine[0], home = g0 && is(g0, true);
  const name = g0 ? (home ? g0.h : g0.a) : fallback.n, live = mine.find((g) => g.st === 'live'), next = mine.find((g) => g.st === 'pre' && g.at > Date.now());
  return { v: `${sport}:${key}`, sport, key, is, mine, name, live, next, l: g0?.l, lg: g0?.lg || fallback.lg || '', logo: (g0 ? (home ? g0.hl : g0.al) : fallback.logo) || '', ab: (g0 ? (home ? g0.hab : g0.aab) : fallback.ab) || (sport === 'f' ? plainName(name).replace(/^(fc|sc|sv|ac|as) /, '').slice(0, 3).toUpperCase() : ''),
    kit: kitCss(deep(kit(name))), order: live ? 0 : next ? next.at : Infinity };
}
// «Alle» und jedes Team als Knopf
export function stripHtml(view, teams, all = ALL_ICON) {
  const btn = (v, kit, pic, name, tag, on) => `<div class="ms-av${v === 'all' ? ' all' : ''}" style="${kit}"><button type="button" data-act="view" data-v="${esc(v)}" aria-pressed="${view === v}" aria-label="${esc(`${name}, ${on ? 'live ' : ''}${tag}`)}" title="${esc(name)}">${pic}${on ? '<i class="ms-dot"></i>' : ''}</button></div>`;
  return btn('all', '', all, 'Alle', 'Partien')
    + teams.map((t) => { const L = t.live, home = L && t.is(L, true); return btn(t.v, t.kit, crest(t.logo, 'lg', t.ab), t.name, L ? `${(home ? L.hs : L.as) ?? 0}:${(home ? L.as : L.hs) ?? 0}` : t.next ? whenShort(t.next.at) : '–', !!L); }).join('');
}
// Gewähltes Team in die Mitte der Leiste holen
export function centerTeam(box) {
  const on = box?.querySelector('[aria-pressed="true"]')?.parentElement;
  if (on) box.scrollLeft = on.offsetLeft - box.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
}
// Seitlich wischen (Handy): nächstes oder voriges Team, oder was order() sonst aufzählt (Fussball: Tage). Nicht in Bereichen, die selbst seitlich scrollen (own), und nicht vom Bildschirmrand aus
const teamOrder = () => [...document.querySelectorAll('.ms-teams [data-v]')].map((n) => n.dataset.v);
export function swipeTeams({ area, own, wide, view, set, order = teamOrder }) {
  let x0 = null, y0 = 0;
  addEventListener('touchstart', (e) => {
    const t = e.touches[0]; x0 = null;
    if (e.touches.length !== 1 || wide.matches || t.clientX < 24 || t.clientX > innerWidth - 24 || !e.target.closest?.(area)) return;
    const o = e.target.closest(own);
    if (o && o.scrollWidth > o.clientWidth + 2) return;
    x0 = t.clientX; y0 = t.clientY;
  }, { passive: true });
  addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
    const dir = dx < 0 ? 1 : -1, all = order(), at = all.indexOf(view()), to = at < 0 ? '' : all[at + dir];
    if (to) set(to, dir);
  }, { passive: true });
  addEventListener('touchcancel', () => { x0 = null; });
}
// Der Spielplan der Übersicht reicht nur rund zwei Wochen weit; bei Premier-League-Teams kommt der Rest der Saison aus ?fbteam= (d)
export function addSeason(out, d, logo, fbPath) {
  for (const x of d.games || []) {
    const at = Date.parse(x.utc);
    if (!at) continue;
    const old = out.find((g) => g.sport === 'f' && Math.abs(g.at - at) < 1.5 * 864e5 && (g.h === d.n || g.a === d.n));
    if (old) { old.diff ??= x.d; continue; }
    if (!x.fin && at < Date.now()) continue;
    const me = { n: d.n, c: d.code, s: x.us }, op = { n: x.o, c: x.oc, s: x.them }, [h, a] = x.home ? [me, op] : [op, me];
    const pic = (t) => logo.get(t.n) || `https://resources.premierleague.com/premierleague25/badges/${Number(t.c)}.svg`;
    out.push({ sport: 'f', id: `fpl-${d.code}-${x.ev}-${x.oc}`, l: 'pl', utc: x.utc, at, st: x.fin ? 'ft' : 'pre', h: h.n, a: a.n, hk: h.n, ak: a.n, hl: pic(h), al: pic(a), hs: h.s ?? null, as: a.s ?? null, diff: x.d, lg: 'Premier League', href: `${fbPath}?team=${encodeURIComponent(d.n)}`, fav: true });
  }
}
const fmt = (o) => { const f = new Intl.DateTimeFormat('de-CH', { timeZone: 'UTC', ...o }); return (key) => f.format(new Date(`${key}T12:00:00Z`)); };
const long = fmt({ weekday: 'long', day: 'numeric', month: 'long' }), short = fmt({ weekday: 'short', day: 'numeric', month: 'numeric' }), monthName = fmt({ month: 'long', year: 'numeric' });
function dayTitle(h, key) {
  const now = Date.now(), name = { [h.dayKey(now)]: 'Heute', [h.dayKey(now + DAY)]: 'Morgen', [h.dayKey(now - DAY)]: 'Gestern' }[key];
  return `${name ? `${name}, ` : ''}${long(key)}`;
}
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
// Gleich flach wie die Live-Box (.msx-live): Farben beider Teams, Uhrzeit in der Mitte, darunter eine Zeile
export function nextBox(h, g) {
  const kt = h.kitsOf(g), rh = h.rankOf(g, true), ra = h.rankOf(g, false), when = h.whenText(g.at), time = h.hhmm(g.at), left = leftText(g.at), tv = h.tvText(g);
  const side = (home) => `<span class="ml-t" style="${home ? kt.h : kt.a}">${h.crest(home ? g.hl : g.al, '', home ? g.hab : g.aab)}<b>${h.esc(home ? g.h : g.a)}</b></span>`;
  const facts = [left && `<b>${h.esc(left)}</b>`, h.esc(g.lg), tv && h.esc(tv), rh && ra && `Plätze <b class="num">${h.esc(rh.rank)}. und ${h.esc(ra.rank)}.</b>`].filter(Boolean);
  return `<a class="msx-live mp-next" href="${h.esc(g.href)}" aria-label="${h.esc(`${when}: ${g.h} gegen ${g.a}, ${g.lg}`)}">
    <span class="ml-b" style="${kt.both}">${side(true)}<span class="ml-m"><strong class="num">${h.esc(time)}</strong><small>${h.esc(when.replace(time, '').trim())}</small></span>${side(false)}</span><span class="ml-d"><span class="ml-f">${facts.map((x) => `<span>${x}</span>`).join('')}</span></span></a>`;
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
  const own = (l) => l.filter((g) => g.lg === t.lg), ref = own(done).at(-1) || own(next)[0] || done.at(-1) || next[0], rank = ref ? h.rankOf(ref, home(ref)) : null;
  const form = done.slice(-5).map((g) => { if (h.hidden(g)) return '<i class="q" aria-label="Resultat verdeckt">?</i>'; const [c, w, s] = resOf(us(g), them(g)); return `<i class="${c}" title="${h.esc(`${w} ${us(g)}:${them(g)} ${home(g) ? 'gegen' : 'bei'} ${opp(g)}`)}">${s}</i>`; }).join('');
  const head = `<div class="mp-th">${h.crest(t.logo, 'lg', t.ab)}<div><h2>${h.esc(t.name)}</h2><p>${h.esc(t.lg)}${rank?.rec ? `, ${h.esc(rank.rec)}` : ''}</p></div>${rank ? `<strong class="num" aria-label="${h.esc(rank.rank)}. Platz">${h.esc(rank.rank)}.</strong>` : ''}${form ? `<div class="mp-form" role="group" aria-label="Letzte Spiele, neustes rechts">${form}</div>` : ''}</div>`;
  const level = (g) => { const r = h.rankOf(g, !home(g)); return g.diff ? `<em class="mp-lv ${hard(g.diff)[1]}">${hard(g.diff)[0]}</em>` : r ? `<em class="mp-lv">${h.esc(r.rank)}. Platz</em>` : ''; };
  const nx = next.find((g) => !heroes.has(h.gkey(g))), nextHtml = nx ? `<a class="mp-nx" href="${h.esc(nx.href)}"><small>${h.esc([h.whenText(nx.at), home(nx) ? 'zu Hause' : 'auswärts', h.tvText(nx)].filter(Boolean).join(', '))}</small>${oppLogo(nx)}<b>${h.esc(opp(nx))}</b>${level(nx)}</a>` : heroes.size ? '' : '<p class="ms-note">Im Moment ist kein nächstes Spiel bekannt.</p>';
  const last = done.at(-1), lastHtml = last && !heroes.has(h.gkey(last)) ? `<h3>Letztes Spiel</h3>${line(h, last)}` : '';
  // Beste Spieler: Premier League aus ?fbteam=, EuroLeague aus den Saisonwerten
  let stars = [];
  const squad = pl?.squad || [], by = (x) => squad.find((p) => p.code === x?.code);
  if (pl) stars = [['g', 'Tore'], ['a', 'Vorlagen'], ['form', 'Form']].map(([k, txt]) => { const x = pl.top?.[k], p = by(x); return p && { img: photoUrl(p.code), n: spaced(p.n), v: String(x.v).replace('.', ','), txt, href: `${h.fb}?spieler=${Number(p.code)}` }; }).filter(Boolean);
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
