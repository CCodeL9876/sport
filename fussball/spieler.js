// Spielerprofil (Premier League): Saison, letzte Spiele, Vergleich auf der Position, alle Spiele, Profil (Steckbrief und Karriere).
// Schüsse, Werte pro Spiel und Ränge: ?fbstats=…&more=1. Daten: ?fbstats= (supabase/functions/fussball); andere Ligen behalten das bisherige Blatt in fussball.js
import { esc, card, note, crest, spaced, count, comma, dateOf, injury, photoUrl, topBar, tabBar, teamKit, longDate } from './seiten.js';
import { kitOfName } from '../teamfarben.js';

const POS = { 1: 'Torhüter', 2: 'Verteidigung', 3: 'Mittelfeld', 4: 'Sturm' };
const MATES = { 1: 'Torhüter', 2: 'Verteidiger', 3: 'Mittelfeldspieler', 4: 'Stürmer' };
const marks = (g) => `${'<i class="g">T</i>'.repeat(Math.min(g.g, 4))}${'<i class="a">V</i>'.repeat(Math.min(g.a, 4))}`;
const tile = (v, t, s) => `<div><b>${esc(v)}</b><span>${esc(t)}</span><small>${esc(s)}</small></div>`;
const nth = (r, v) => (v > 0 && r <= 20 ? `${r}. der Liga` : '');

// ---------- Schüsse und Leistung: ganze Saison oder ein Spiel (Werte aus &more=1, FPL-Core-Insights) ----------
const OUT = { g: 'Tor', s: 'gehalten', m: 'daneben', b: 'abgeblockt', p: 'Pfosten oder Latte', l: 'auf der Linie geklärt' }, BODY = { r: 'Rechter Fuss', l: 'Linker Fuss', h: 'Kopf' };
export const shotText = ([, , xg, out, body, min], where) => `<b>${OUT[out] || 'Schuss'}</b>, ${esc(where)}, ${Number(min) || 0}. Minute. ${BODY[body] ? `${BODY[body]}, ` : ''}Torchance ${Math.max(1, Math.round((Number(xg) || 0) * 100))} %.`;
// Halber Platz in Metern (68 breit), Tor oben, aus der Sicht des Schützen; die Quelle misst beide Richtungen in Prozent
function shotMap(list, total) {
  const sorted = [...list].sort((a, b) => (a.s[3] === 'g') - (b.s[3] === 'g') || b.s[2] - a.s[2]);
  const dots = sorted.map(({ s, where }) => `<circle class="${s[3] === 'g' ? 'go' : s[3] === 's' ? 'on' : ''}" cx="${(68 - Math.min(100, Math.max(0, Number(s[1]) || 0)) * 0.68).toFixed(1)}" cy="${Math.min(34.6, Math.max(0.4, (Number(s[0]) || 0) * 1.05)).toFixed(1)}" r="${(0.85 + Math.sqrt(Math.max(0, Number(s[2]) || 0)) * 2.6).toFixed(2)}" data-say="${esc(shotText(s, where))}"/>`).join('');
  const goals = list.filter((x) => x.s[3] === 'g').length, first = [...list].reverse().find((x) => x.s[3] === 'g') || list.at(-1), miss = total - list.length;
  const say = !list.length ? 'Kein Schuss.' : list.length > 8 ? 'Je grösser der Kreis, desto besser die Chance. Tippe auf einen Schuss.' : shotText(first.s, first.where);
  return `<svg class="sh-map" viewBox="0 -2.6 68 38" role="img" aria-label="Schusskarte: ${count(list.length, 'Schuss', 'Schüsse')}, ${count(goals, 'Tor', 'Tore')}"${list.length ? ' data-act="pl-shot"' : ''}><path d="M1 0H67M1 0V35.4M67 0V35.4M13.84 0V16.5H54.16V0M24.84 0V5.5H43.16V0M26.7 16.5A9.15 9.15 0 0 0 41.3 16.5M30.34 0V-1.8H37.66V0"/>${dots}</svg>
    ${list.length ? '<div class="sh-key"><span><i class="go"></i>Tor</span><span><i class="on"></i>gehalten</span><span><i></i>daneben oder abgeblockt</span></div>' : ''}<p class="sh-say" aria-live="polite">${say}</p>${miss > 0 && list.length ? note(`Bei ${miss === 1 ? 'einem weiteren Schuss' : `${miss} weiteren Schüssen`} fehlt der Ort.`) : ''}`;
}
function perfCard(d, more, sel) {
  const played = d.games.map((g) => ({ g, m: more.games.find((x) => (g.home ? x.a : x.h) === g.oc && (g.home ? x.h : x.a) !== g.oc) })).filter((x) => x.m && x.g.min > 0);
  if (!played.length) return '';
  const cur = played.find((x) => x.g.utc === sel), list = cur ? [cur] : played, pos = d.p.pos, where = (g) => `${g.home ? 'gegen' : 'bei'} ${g.o}`;
  const has = (k) => list.some((x) => x.m.v[k] != null), sum = (k) => list.reduce((a, x) => a + (Number(x.m.v[k]) || 0), 0), dec = (v, n = 1) => comma(v, n);
  const box = (v, t, s) => `<div><b>${v}</b><span>${esc(t)}</span><small>${esc(s)}</small></div>`, int = (k) => Math.round(sum(k));
  const shots = int('sh'), won = int('dw'), duels = won + int('dl'), best = Math.max(...list.map((x) => Number(x.m.v.top) || 0));
  const touches = box(cur ? int('tc') : Math.round(sum('tc') / list.length), 'Ballkontakte', cur ? `${int('ps')} Pässe${cur.m.v.pp ? `, ${Math.round(cur.m.v.pp)} %` : ''}` : 'pro Spiel');
  const duel = box(!duels ? '–' : cur ? `${won} von ${duels}` : `${Math.round(won / duels * 100)} %`, 'Zweikämpfe', 'gewonnen'), chances = box(int('ch'), int('ch') === 1 ? 'Chance' : 'Chancen', 'herausgespielt');
  const run = box(has('km') ? (cur ? dec(sum('km')) : Math.round(sum('km'))) : '–', 'Kilometer', int('sp') ? count(int('sp'), 'Sprint', 'Sprints') : '') + box(best ? dec(best) : '–', 'km/h', 'Spitze');
  const vals = pos === 1 ? box(int('sv'), int('sv') === 1 ? 'Parade' : 'Paraden', '') + box(has('gp') ? dec(sum('gp')) : '–', 'Tore verhindert', '') + touches + box(int('lb'), 'Lange Bälle', 'angekommen') + run
    : pos === 2 ? box(int('rc'), int('rc') === 1 ? 'Ballgewinn' : 'Ballgewinne', count(int('cl'), 'Klärung', 'Klärungen')) + duel + touches + chances + run : box(shots, shots === 1 ? 'Schuss' : 'Schüsse', `${int('on')} aufs Tor`) + chances + touches + duel + run;
  const known = list.flatMap((x) => x.m.s.map((s) => ({ s, where: where(x.g) })));
  const map = pos === 1 ? '' : shots && !known.length ? note('Zu den Schüssen fehlen die Orte in der Quelle.') : shotMap(known, shots);
  const chip = (id, on, a, b) => `<button type="button" data-act="pl-game" data-id="${esc(id)}" aria-pressed="${on}">${esc(a)}<small>${esc(b)}</small></button>`;
  const strip = `<div class="sh-games" role="group" aria-label="Saison oder Spiel wählen">${chip('all', !cur, 'Saison', count(played.length, 'Spiel', 'Spiele'))}${[...played].reverse().map((x) => chip(x.g.utc, x === cur, x.g.os, x.g.us != null ? `${x.g.us}:${x.g.them}` : '')).join('')}</div>`;
  return card(pos === 1 ? 'Leistung' : 'Schüsse und Leistung', `${strip}${map}<div class="sh-vals">${vals}</div>`, cur ? esc(`${where(cur.g)}${cur.g.us != null ? `, ${cur.g.us}:${cur.g.them}` : ''}`) : '');
}
// Ränge nach Thema; ohne die neuen Werte der bisherige Vergleich
function rankCard(d, more, pick) {
  const c = more?.cmp, cur = c?.groups.find((x) => x.t === pick) || c?.groups[0];
  if (!cur) return '';
  const tabs = `<div class="fb-seg sh-cmp" role="group" aria-label="Thema">${c.groups.map((x) => `<button type="button" data-act="pl-cmp" data-to="${esc(x.t)}" aria-pressed="${x === cur}">${esc(x.t)}</button>`).join('')}</div>`;
  return card('Im Vergleich', tabs + cur.rows.map((x) => cmpRow(x.k, comma(x.v, Number(x.d) || 0), x.r, c.n)).join(''), `${MATES[d.p.pos] || 'Spieler'}, pro 90 Min.`);
}
const cmpRow = (k, v, r, n) => `<div class="rp-cmp"><p><span>${esc(k)}</span><b>${esc(v)}</b></p><div><i style="width:${(100 - (Number(r) - 1) / Math.max(1, Number(n)) * 100).toFixed(1)}%"></i></div><small>${esc(r)}. von ${esc(n)}</small></div>`;
function seasonTab(d, more, sel, pick) {
  const { p } = d, attack = p.pos >= 3, last = d.games.slice(-10);
  const goals = tile(p.g, p.g === 1 ? 'Tor' : 'Tore', nth(d.rank.g, p.g) || `erwartet ${comma(p.xg, 1)}`), assists = tile(p.a, p.a === 1 ? 'Vorlage' : 'Vorlagen', nth(d.rank.a, p.a) || `erwartet ${comma(p.xa, 1)}`);
  const min = tile(p.min, 'Minuten', `${p.sta}-mal Startelf`), clean = tile(p.cs, 'ohne Gegentor', `von ${count(d.games.filter((g) => g.min > 0).length, 'Einsatz', 'Einsätzen')}`);
  const tiles = p.pos === 1 ? tile(p.sv, 'Paraden', p.min ? `${comma(p.sv / p.min * 90, 1)} pro 90 Min.` : '') + clean + min
    : p.pos === 2 ? clean + tile(p.g + p.a, 'Tore und Vorlagen', `${p.g} und ${p.a}`) + min : (p.a > p.g ? assists + goals : goals + assists) + min;
  const val = (g) => (attack ? g.xg + g.xa : Math.max(0, g.p)), max = Math.max(attack ? 0.5 : 20, ...last.map(val));
  const bars = last.map((g) => `<div${g.min ? '' : ' class="off"'} title="${esc(`${dateOf(g.utc)} ${g.home ? 'gegen' : 'bei'} ${g.o}: ${g.min ? `${g.min} Min.` : 'kein Einsatz'}`)}"><span>${marks(g)}</span>${g.min ? `<u style="height:${Math.max(2, val(g) / max * 84).toFixed(0)}px"></u>` : '<b>–</b>'}<small>${esc(g.os)}</small></div>`).join('');
  const label = last.map((g) => `${g.o}: ${g.min ? `${g.min} Minuten${g.g ? `, ${count(g.g, 'Tor', 'Tore')}` : ''}${g.a ? `, ${count(g.a, 'Vorlage', 'Vorlagen')}` : ''}` : 'kein Einsatz'}`).join('; ');
  const key = last.some((g) => g.g || g.a) ? '<i class="g">T</i> Tor <i class="a">V</i> Vorlage. ' : '';
  const course = last.length ? card(`Letzte ${last.length === 1 ? 'Partie' : `${last.length} Spiele`}`, `<div class="rp-bars" role="img" aria-label="${esc(label)}">${bars}</div>${note(`${key}${attack ? 'Die Balken zeigen, wie viele Tore und Vorlagen nach den Chancen zu erwarten waren.' : 'Die Balken zeigen die Punkte der Spielwertung.'}`)}`) : '';
  const ok = more?.available && Array.isArray(more.games) && Array.isArray(more.cmp?.groups); // ältere Funktion: kennt &more=1 nicht
  const perf = !more ? card('Schüsse und Leistung', note('Lade …')) : ok ? perfCard(d, more, sel) : '';
  const c = d.cmp || { rows: [] };
  const compare = card('Im Vergleich', c.rows.length ? c.rows.map((x) => cmpRow(x.k, comma(x.v), x.r, c.n)).join('')
    : note(`Zu wenig gespielt für einen Vergleich (nötig sind ${Number(c.need) || 180} Minuten).`), c.rows.length ? `${MATES[p.pos] || 'Spieler'}, pro 90 Min.` : '');
  const cols = p.pos === 1 ? [['cs', 'Ohne Gegentor'], ['sv', 'Paraden']] : [['g', 'Tore'], ['a', 'Vorlagen']];
  const rows = [{ s: d.season, ...p }, ...d.past];
  const seasons = d.past.length ? card('Saisons', `<table class="rp-tab"><thead><tr><th><span class="sr-only">Saison</span></th>${cols.map(([, t]) => `<th>${t}</th>`).join('')}<th>Minuten</th></tr></thead><tbody>${rows.map((x) => `<tr><th>${esc(x.s)}</th>${cols.map(([k]) => `<td>${Number(x[k]) || 0}</td>`).join('')}<td>${Number(x.min) || 0}</td></tr>`).join('')}</tbody></table>`, 'Premier League') : '';
  return `<div class="rp-tiles">${tiles}</div><div class="rp-cols"><div>${perf}${course}</div><div>${ok && rankCard(d, more, pick) || compare}${seasons}</div></div>`;
}
function gamesTab(d, fixture) {
  const list = d.games.filter((g) => g.us != null).reverse();
  const row = (g) => fixture(g, `<span class="dt">${dateOf(g.utc)}</span>${crest(g.oc)}<span class="rp-who"><b>${esc(g.o)}</b><small>${g.home ? 'zu Hause' : 'auswärts'}, ${g.min ? `${esc(g.min)}&nbsp;Min.` : 'kein Einsatz'}${d.p.pos === 1 && g.sv ? `, ${count(g.sv, 'Parade', 'Paraden')}` : ''}${g.r ? ', Rot' : g.y ? ', Gelb' : ''}</small></span><span class="rp-marks">${marks(g)}</span><em class="rp-res ${g.us > g.them ? 'w' : g.us < g.them ? 'l' : 'd'}">${esc(g.us)}:${esc(g.them)}</em>`, `rp-game${g.min ? '' : ' off'}`);
  return card('Alle Spiele der Saison', list.length ? list.map(row).join('') : note('Noch keine Spiele in dieser Saison.'));
}
// Reiter «Profil»: Steckbrief, Summen, Stationen mit Balken für Spiele und Tore, Nationalteam, Jugend. Angaben ohne Wert bleiben weg
const english = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
const SCHUETZE = [['pen', 'Elfmeter'], ['fk', 'Freistösse'], ['ck', 'Ecken']];
// Transfers den Stationen zuordnen: Map Station → { fee: '44,5 Mio. €' | 'ablösefrei' | '', from: Verein, der ausleiht }.
// Die Quellen schreiben Vereine verschieden («Roma»/«AS Roma», «Bayern Munich»/«Bayern München»); was nicht sicher passt, bleibt weg
const RESERVE = /^(b|c|ii|iii|2|3|u\d{2}|atletic|castilla)$/;
const words = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\(loan\)/g, '').split(/[^a-z0-9]+/).filter((w) => w && !/^(fc|afc|cf|sc|sv|ac|as|ss|rc|club|de|1)$/.test(w));
function fit(a, b) { // 3 gleich, 2 ein Name steckt im andern, 1 ähnlich, 0 verschieden
  const x = words(a), y = words(b), [s, l] = x.length <= y.length ? [x, y] : [y, x];
  if (!s.length || x.filter((w) => RESERVE.test(w)).join() !== y.filter((w) => RESERVE.test(w)).join()) return 0;
  const near = (w) => l.some((v) => v === w || (w.length > 5 && v.slice(0, 6) === w.slice(0, 6)));
  return s.join() === l.join() ? 3 : s.every((w) => l.includes(w)) ? 2 : s.some(near) ? 1 : 0;
}
const money = (v) => (v >= 1e6 ? `${comma(v / 1e6, 1).replace(/,0$/, '')} Mio. €` : `${String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '’')} €`);
const isLoan = (t) => /loan|leih/i.test(t.type), isBack = (t) => /back|return|end of/i.test(t.type);
export const feeOf = (t) => (Number(t.fee) > 0 ? money(Number(t.fee)) : isLoan(t) ? '' : /free|ablösefrei/i.test(t.type) ? 'ablösefrei' : '');
export function movesOf(career, transfers) {
  const out = new Map(), clubs = career.filter((c) => c.kind === 'club');
  for (const c of clubs.filter((x) => x.loan)) {
    const t = (transfers || []).find((x) => isLoan(x) && !isBack(x) && fit(x.to, c.team) && Math.abs(Number(String(x.date).slice(0, 4)) - c.from) <= 1);
    const own = clubs.filter((x) => !x.loan && x.from <= c.from && (x.to ?? 9999) >= (c.to ?? 9999));
    const owner = (t && own.find((x) => fit(t.from, x.team) > 1)) || own.sort((a, b) => (a.from === c.from) - (b.from === c.from) || b.from - a.from)[0]; // im gleichen Jahr gekommen = eher der neue Verein
    out.set(c, { fee: '', from: owner?.team || t?.from || '' });
  }
  for (const t of transfers || []) {
    const fee = isLoan(t) || isBack(t) ? '' : feeOf(t), y = Number(String(t.date).slice(0, 4));
    if (!fee) continue;
    const best = clubs.filter((c) => !c.loan && !out.has(c)).map((c) => ({ c, f: fit(t.to, c.team), gap: Math.abs(y - c.from) })).filter((x) => x.f && x.gap <= (x.f > 1 ? 1 : 0)).sort((a, b) => b.f - a.f || a.gap - b.gap)[0];
    if (best) out.set(best.c, { fee, from: '' });
  }
  return out;
}
// Titel: deutsche Namen und der Verein, bei dem sie gewonnen wurden. Die Quelle nennt nur Saison, Wettbewerb und Land; passt die Saison
// nicht zu genau einer Station, steht der Titel unter «Weitere Titel»
const TITEL = [[/^premier league$/i, /england/i, 'Englischer Meister'], [/^bundesliga$/i, /german/i, 'Deutscher Meister'], [/^bundesliga$/i, /austria/i, 'Österreichischer Meister'], [/^(la ?liga|primera divisi[oó]n)/i, /spain/i, 'Spanischer Meister'], [/^serie a$/i, /ital/i, 'Italienischer Meister'],
  [/^ligue 1/i, /france/i, 'Französischer Meister'], [/^super league/i, /switz/i, 'Schweizer Meister'], [/^eredivisie/i, /nether/i, 'Niederländischer Meister'], [/^(primeira liga|liga portugal)/i, /portugal/i, 'Portugiesischer Meister'], [/^(efl cup|league cup|carabao cup)/i, /england/i, 'Ligapokal'],
  [/^(fa )?community shield/i, /./, 'Community Shield'], [/^dfb.?pokal/i, /./, 'DFB-Pokal'], [/^(dfl.?)?super ?cup/i, /german/i, 'Deutscher Supercup'], [/uefa super ?cup/i, /./, 'Europäischer Supercup'], [/^super ?cup/i, /europe|world/i, 'Europäischer Supercup'], [/club world cup/i, /./, 'Klub-Weltmeister'],
  [/^(fifa )?world cup$/i, /./, 'Weltmeister'], [/^(uefa )?(euro championship|european championship|euro)$/i, /./, 'Europameister'], [/^uefa (champions league|europa league|conference league|europa conference league|nations league)$/i, /./, 0]];
const NATION = /^(fifa |uefa |caf |concacaf |conmebol )?(world cup|euro\b|european championship|nations league|copa am[eé]rica|africa cup|gold cup|asian cup|confederations)/i, KEINE = /\bu-?\d\d\b|youth|junior|friendl|primavera|reserve|premier league 2|development|testspiel/i;
export function titlesOf(career, titles, transfers) {
  const at = new Map(), rest = [], add = (c, n, y) => { const l = c ? at.get(c) || at.set(c, []).get(c) : rest, x = l.find((t) => t.n === n); if (!x) l.push({ n, y: [y] }); else if (!x.y.includes(y)) x.y.push(y); };
  for (const t of titles || []) {
    const raw = String(t.c || '').trim(), ys = (String(t.s).match(/\d{4}/g) || []).map(Number); if (!raw || !ys.length || KEINE.test(raw)) continue;
    const hit = TITEL.find(([re, land]) => re.test(raw) && land.test(t.l || '-')), name = hit ? hit[2] || raw.replace(/^uefa /i, '') : raw, a = ys[0], b = ys[1] || ys[0];
    const y = /super ?cup|shield/i.test(raw) ? a : b, nat = NATION.test(raw) && !/club/i.test(raw), list = career.filter((c) => c.kind === (nat ? 'nat' : 'club') && (nat || !words(c.team).some((w) => RESERVE.test(w))));
    let fit = list.filter((c) => c.from <= a && (c.to ?? 9999) >= b);
    if (b > a && fit.some((c) => c.loan)) fit = fit.filter((c) => c.loan);
    if (!fit.length) fit = list.filter((c) => c.from >= a && c.to != null && c.to <= b); // Halbjahr, z. B. Leihe im Frühling
    const winter = !nat && b > a && (transfers || []).some((x) => !isBack(x) && /^\d{4}-0[1-3]/.test(x.date) && Number(x.date.slice(0, 4)) === b); // Wechsel im Winter: alter oder neuer Verein?
    add(fit.length === 1 && !winter ? fit[0] : null, name, y);
  }
  for (const l of [...at.values(), rest]) { l.forEach((x) => x.y.sort((p, q) => p - q)); l.sort((p, q) => q.y.length - p.y.length || q.y.at(-1) - p.y.at(-1)); }
  return { at, rest };
}
const CUP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.5H4V7a3 3 0 0 0 3.2 3M17 5.5h3V7a3 3 0 0 1-3.2 3M12 14v3.5M8.5 20h7M10 17.5h4"/></svg>';
const honours = (l) => (l?.length ? `<ul class="pr-hon">${l.map((t) => `<li>${CUP}<span><b>${esc(t.n)}</b> ${esc(t.y.join(', '))}</span></li>`).join('')}</ul>` : '');
export const clubOf = (c) => String(c.team).replace(/\s*\(loan\)\s*$/i, '');
const initials = (n) => { const w = String(n).replace(/[^\p{L}\s-]/gu, '').split(/[\s-]+/).filter((x) => x && !/^(FC|AFC|SV|SC|CF|TSV)$/i.test(x)); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || '?').slice(0, 2)).toUpperCase(); };
export function careerCards({ d, career: raw, transfers, titles, height, place, land, logoOf }) {
  const career = raw.map((c) => ({ ...c, team: clubOf(c) })), moves = movesOf(career, transfers), won = titlesOf(career, titles, transfers);
  const { p } = d, club = d.team?.n || '';
  const order = SCHUETZE.filter(([k]) => p[k] > 0 && p[k] <= 3).map(([k, t]) => `${t}: ${p[k]}. Schütze`).join(', ');
  const facts = [['Geboren', longDate(p.birth)], ['Geburtsort', place], ['Nationalität', land?.name], ['Grösse', height ? `${comma(height / 100)} m` : ''], ['Rückennummer', p.no || ''], ['Im Verein seit', longDate(p.join)], ['Standards', order, 1]].filter((x) => x[1]);
  const sheet = facts.length ? card('Steckbrief', `<dl class="pr-facts">${facts.map(([k, v, w]) => `<div${w ? ' class="w"' : ''}><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`) : '';
  const of = (k) => career.filter((c) => c.kind === k), sum = (l, k) => l.reduce((a, c) => a + (c[k] || 0), 0), clubs = of('club'), nat = of('nat'), youth = of('youth'), most = Math.max(1, ...[...clubs, ...nat].map((c) => c.gp || 0));
  const years = (c) => `${c.to == null ? `seit ${c.from}` : c.to > c.from ? `${c.from} bis ${c.to}` : c.from}${moves.get(c)?.from ? `, ausgeliehen von ${moves.get(c).from}` : ''}`;
  const tag = (c) => { const fee = moves.get(c)?.fee; return c.loan ? '<em>Leihe</em>' : fee ? `<em>${/\d/.test(fee) ? '<span class="sr-only">Ablösesumme </span>' : ''}${esc(fee)}</em>` : ''; };
  const bar = (v, t, cls) => `<div class="pr-bar ${cls}"><i style="width:${(v / most * 100).toFixed(1)}%"></i><span>${t}</span></div>`;
  const badge = (c) => {
    if (c.kind === 'nat') return isHome(c) ? `<span class="pr-crest flag" aria-hidden="true">${land.em}</span>` : `<span class="pr-crest" aria-hidden="true">${esc(initials(c.team))}</span>`;
    const u = logoOf(c.team), [bg, fg] = kitOfName(c.team);
    return u ? `<span class="pr-crest img"><img src="${esc(u)}" alt="" loading="lazy"></span>` : `<span class="pr-crest" style="background:${bg};color:${fg}" aria-hidden="true">${esc(initials(c.team))}</span>`;
  };
  const iso = String(p.cc || '').toUpperCase();
  const isHome = (c) => land && (c.team === land.name || (/^[A-Z]{2}$/.test(iso) && english?.of(iso) === c.team) || { 'GB-ENG': 'England', 'GB-SCT': 'Scotland', 'GB-WLS': 'Wales', 'GB-NIR': 'Northern Ireland' }[iso] === c.team);
  const st = (c) => `<li>${badge(c)}<div><h4>${esc(c.kind === 'nat' && isHome(c) ? land.name : c.team)}${tag(c)}</h4><p>${esc(years(c))}</p>${c.gp != null ? bar(c.gp, count(c.gp, 'Spiel', 'Spiele'), '') : ''}${c.g != null && p.pos !== 1 ? bar(c.g, count(c.g, 'Tor', 'Tore'), 'g') : ''}${honours(won.at.get(c))}</div></li>`;
  const list = (title, l) => (l.length ? card(title, `<ol class="pr-way">${l.map(st).join('')}</ol>`) : '');
  const caps = sum(nat, 'gp'), tiles = [[sum(clubs, 'gp'), 'Ligaspiele', 'im Verein'], ...(p.pos === 1 ? [] : [[sum(clubs, 'g'), 'Ligatore', 'im Verein']]), ...(caps ? [[caps, 'Länderspiele', p.pos === 1 ? '' : count(sum(nat, 'g'), 'Tor', 'Tore')]] : [])];
  return sheet + (career.length ? `<div class="rp-tiles" style="grid-template-columns:repeat(${tiles.length},1fr)">${tiles.map((t) => tile(...t)).join('')}</div>${list('Vereine', clubs)}${list('Nationalteam', nat)}${won.rest.length ? card('Weitere Titel', honours(won.rest)) : ''}${list('Jugend', youth)}` : card('Karriere', note('Zur Karriere gibt es keine Angaben.')));
}
// Vor- und Nachname trennen: «Virgil | van Dijk»
const cutOf = (n) => { const i = n.search(/ (?:van|von|de|der|den|dos|da|di|el|le|la|mac) /i); return i > 0 ? i : n.lastIndexOf(' '); };
// d = Antwort (null = lädt), name/team = bekannt, bevor die Daten da sind, career = fertiger Reiter «Profil», land = Name des Landes
export function playerPage({ d, name, team, tab, fixture, career, land, age, more, sel, pick }) {
  const p = d?.p, club = d?.team?.n || team || '', [bg, fg] = teamKit(club), full = p ? p.fn : spaced(name || 'Spieler'), cut = cutOf(full);
  const i = p && injury(p), facts = [POS[p?.pos], age ? `${age} Jahre` : '', land].filter(Boolean).join(', ');
  const head = `<div class="rp-pl" style="background:${bg};color:${fg}"><div>${club ? `<button type="button" class="rp-club" data-act="fb-team" data-team="${esc(club)}">${crest(d?.team?.code)}${esc(club)}</button>` : ''}
      <h3${full.length > 22 ? ' class="long"' : ''}>${cut > 0 ? `${esc(full.slice(0, cut))}<br>${esc(full.slice(cut + 1))}` : esc(full)}</h3><p>${esc(facts)}</p>${i ? `<p class="rp-out">${i.level === 'no' ? `${esc(i.what)}, ${i.when === 'offen' ? 'Rückkehr offen' : esc(i.when)}` : `${esc(i.what)}, ${esc(i.when)} Chance auf Einsatz`}</p>` : ''}</div>
    <span class="rp-big${p?.code ? ' photo' : ''}">${p?.code ? `<img class="ph" src="${photoUrl(p.code)}" alt="Foto von ${esc(full)}">` : ''}</span></div>`;
  const body = !d ? card('Saison', note('Lade …')) : !d.available ? card('Keine Daten', note('Zu diesem Spieler gibt es gerade kein Profil.')) : tab === 'games' ? gamesTab(d, fixture) : tab === 'career' ? career : seasonTab(d, more, sel, pick) + (more?.available && more.games ? '<p class="rp-src">Quellen: Premier League, <a href="https://github.com/olbauday/FPL-Core-Insights" target="_blank" rel="noopener">FPL-Core-Insights</a>. Schüsse und Laufwerte kommen zweimal am Tag dazu.</p>' : '');
  return `<div class="rp-in">${topBar('Spielerprofil')}${head}${d && !d.available ? '' : tabBar([['main', 'Saison'], ['games', 'Spiele'], ['career', 'Profil']], tab)}<div class="rp-body" role="tabpanel">${body}</div></div>`;
}
