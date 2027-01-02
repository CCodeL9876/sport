// Fussball-Bereich: Spielübersicht (Resultate und anstehende Spiele) pro Tag, nach Liga gruppiert, eigene Teams oben.
// Daten über die eigene Supabase-Funktion „fussball“ (?fb=1): grosse Ligen, Champions League und Nationalteams aus Big Balls,
// 2. Bundesliga aus OpenLigaDB, Schweizer Ligen aus der GOAL API. UCL/PL mit Sportradar-Aufstellungen und Live-Statistik (?fbdetail=). Zugang und Profil wie im Basketball-Bereich (gate.js, Profil aus dem Speicher).

import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { tvOf } from './tv.js';
import * as konto from '../profil.js';
import { kitOfName, pair, tint } from '../teamfarben.js';
import { esc, MON, short as shortTeam } from './seiten.js';
import { hasPage, hasReport, reportHtml } from './bericht.js';
import { previewHtml } from './vorschau.js';
import { chanceHtml, courseHtml, elevenHtml, pickTeam } from './saison.js';
import { leagueHtml, entryHtml, entryText } from './liga.js';
import { teamHtml } from './team.js';
import { playerPage, careerCards } from './spieler.js';
import { lineupView } from './aufstellung.js';
import { teamPage, crest, dayKey, hhmm, whenText, stripHtml, teamInfo, centerTeam, swipeTeams, addSeason, ADD_ICON } from '../meinsport/partien.js';

const DATA_URL = `${SUPABASE_URL}/functions/v1/fussball`;
const LIVE_POLL_MS = 60 * 1000;
const IDLE_POLL_MS = 10 * 60 * 1000;
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* privates Fenster */ } },
};
try { sessionStorage.setItem('el-started', '1'); } catch { /* privates Fenster */ } // siehe start-boot.js
// Ohne Profil zurück zum Basketball-Bereich (dort Anmeldung)
if (!store.get('el-profile-name', '')) { try { sessionStorage.setItem('el-next', location.pathname); } catch { /* privates Fenster */ } location.replace('../basketball/euroleague/'); }

// Lieblingsteams: genaue Teamnamen (lokal gespeichert, unter «Ich» wählbar). Ältere Geräte haben nur Stichwörter
// (el-fb-fav) – die werden beim ersten Laden der Spiele in Teamnamen umgewandelt.
const LEGACY_FAV = (() => {
  try { const v = JSON.parse(store.get('el-fb-fav', 'null')); if (Array.isArray(v) && v.length) return v.map(String); } catch { /* kaputt */ }
  return [];
})();
let FAV = (() => {
  try { const v = JSON.parse(store.get('el-fb-fav2', 'null')); if (Array.isArray(v)) return new Map(v.map((n) => [String(n).toLowerCase(), String(n)])); } catch { /* kaputt */ }
  return null;
})();
const saveFav = () => store.set('el-fb-fav2', JSON.stringify([...FAV.values()]));

// Wie im Basketball-Bereich: Teams hängen am Profil (Funktion „euroleague“), damit sie auf allen Geräten gelten.
// Lokal bleibt eine Kopie, damit die Seite sofort und auch ohne Netz die richtigen Teams zeigt.
let favSaveTimer = 0;
function pushFav() {
  clearTimeout(favSaveTimer);
  favSaveTimer = setTimeout(async () => {
    if (!konto.signedIn() || !FAV) return;
    const res = await konto.call('profile-fbsave', { fbFavorites: [...FAV.values()] });
    if (!res.ok) toast('Teams nur auf diesem Gerät gespeichert – Profil gerade nicht erreichbar.');
  }, 800);
}
// Stand der Teams im Profil: undefined = Antwort steht aus, 'none' = keine gespeichert, 'offline' = nicht erreichbar, 'ok'
let profileFav;
async function pullFav() {
  const res = await konto.load();
  if (res.error === 'abgemeldet') { location.href = '../basketball/euroleague/'; return; }
  if (!res.ok) profileFav = 'offline';
  else if (Array.isArray(res.fbFavorites) && res.fbFavorites.length) {
    profileFav = 'ok';
    if (sheet?.id === 'fav') return; // gerade am Wählen: nicht dazwischenfunken
    FAV = new Map(res.fbFavorites.map((n) => [String(n).toLowerCase(), String(n)])); saveFav();
    render();
  } else profileFav = 'none';
  settleFav();
}
// Nach Profil-Antwort und Spielplan: Teams vom Gerät ins leere Profil übernehmen – oder, wenn es nirgends Teams gibt,
// die Auswahl öffnen (Pflicht, mindestens ein Team)
function settleFav() {
  if (!data || profileFav === undefined || profileFav === 'ok') return;
  if (FAV?.size) { if (profileFav === 'none') { pushFav(); profileFav = 'ok'; } return; }
  if (!sheet) openFav(true);
}

const $ = (sel) => document.querySelector(sel);
const zParts = (d, opts) => {
  const o = {};
  try { new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', hourCycle: 'h23', ...opts }).formatToParts(d).forEach((x) => { o[x.type] = x.value; }); } catch { /* alter Browser */ }
  return o;
};
const zDate = (d) => { const o = zParts(d, { year: 'numeric', month: '2-digit', day: '2-digit' }); return `${o.year}-${o.month}-${o.day}`; };
const zTime = (d) => { const o = zParts(d, { hour: '2-digit', minute: '2-digit' }); return `${o.hour}:${o.minute}`; };
const isFavName = (n) => { const k = String(n ?? '').toLowerCase(); return FAV ? FAV.has(k) : LEGACY_FAV.some((w) => k.includes(w)); };
const isFav = (m) => isFavName(m.h) || isFavName(m.a);
const LOGO_OK = /^(https:\/\/(upload\.wikimedia\.org|i\.imgur\.com|assets\.dfb\.de|media\.api-sports\.io|(www\.)?live-football-api\.com|img\.uefa\.com|derivates\.kicker\.de|s\.hs-data\.com|api\.bigballsdata\.com\/v1\/assets)\/|data:image\/(png|jpeg|gif|webp);base64,)/;
const logo = (u) => `<span class="fb-logo">${LOGO_OK.test(u || '') ? `<img src="${esc(u)}" alt="" loading="lazy">` : ''}</span>`;

let data = null, error = '', sel = '', mineOnly = false, mineTeam = 'all', timer = 0, staleNote = '';
// «Stand von 21:40 Uhr» bzw. an einem anderen Tag «Stand vom 18.11., 21:40 Uhr» (Schweizer Zeit)
const standText = (iso) => {
  const d = new Date(iso); if (!Number.isFinite(d.getTime())) return '';
  const f = (o) => new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', ...o }).format(d);
  const day = f({ day: 'numeric', month: 'numeric' }), now = new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', day: 'numeric', month: 'numeric' }).format(new Date());
  return day === now ? `Stand von ${f({ hour: '2-digit', minute: '2-digit' })} Uhr` : `Stand vom ${day}, ${f({ hour: '2-digit', minute: '2-digit' })} Uhr`;
};
const staleText = (why, iso) => `${why === 'net' ? 'Offline' : 'Datenquelle gerade nicht erreichbar'}. Angezeigt wird der letzte Stand${standText(iso) ? ` (${standText(iso).replace(/^Stand (von|vom) /, '')})` : ''}.`;

const open = new Set();
const goalsCache = new Map(); // id → { goals, final } (nach Spielende nicht mehr neu laden)
const lastSum = new Map(); // id → Tore beim letzten Laden (neues Tor erkennen)
const goalsOf = (m) => m.goals || goalsCache.get(m.id)?.goals;
const detailTab = new Map(); // Premier League aufgeklappt: 'goals' | 'lineup' | 'stats'
const detailCache = new Map(); // `${id}|${kind}` → Antwort von ?fbdetail=

// Blatt von unten mit Tabelle und Torschützen (grosse Ligen)
const ZONE_NAME = { up: 'Aufstieg', upq: 'Aufstiegs-Play-offs', cl: 'Champions League', clq: 'CL-Qualifikation', el: 'Europa League', co: 'Conference League', rel: 'Relegation', ab: 'Abstieg',
  'ucl-r16': 'Achtelfinale', 'ucl-playoff': 'Play-off-Runde', 'ucl-out': 'Ausgeschieden' };
const TABLE_LEAGUES = new Set(['ucl', 'pl', 'efl', 'bl1', 'laliga', 'seriea', 'ligue1', 'chsl', 'chcl']);
const leagueCache = new Map(); // `${id}|${kind}` → Antwort von ?fbleague=
// Desktop-Dashboard (drei Spalten, Grenze wie in fussball.css): links Ligen und Teams, rechts Tabelle, Torschützen, letzte Tore
const DASH = matchMedia('(min-width:1100px)');
let focusLg = '', tableLg = ''; // Filter der Spielliste; gewählte Tabelle (leer = erste Liga des Tages)
let page = null; // offene Seite über der Liste: { t: 'rep' | 'team' | 'pl', id, tab, … }
const repCache = new Map(); // id → Antwort von ?fbreport=
let sheet = null; // { id, tab: 'table' | 'scorers' }; fromMe: von der Seite «Ich» geöffnet

function dayLabel(key) {
  const today = zDate(new Date());
  const t = new Date(`${today}T12:00:00`), d = new Date(`${key}T12:00:00`);
  const diff = Math.round((d - t) / 864e5);
  return diff === 0 ? 'Heute' : diff === -1 ? 'Gestern' : diff === 1 ? 'Morgen' : WD[d.getDay()];
}

function status(m) {
  if (m.st === 'ft') return '<span class="fb-st ft">Ende</span>';
  if (m.st === 'ht') return '<span class="fb-st live">HZ</span>';
  if (m.st === 'live') return `<span class="fb-st live">${m.min ? `${esc(m.min)}'` : '<i class="live-dot" aria-hidden="true"></i>Live'}</span>`;
  if (m.st === 'off') return `<span class="fb-st off">${esc(/postpon/i.test(m.note) ? 'Verschoben' : /cancel/i.test(m.note) ? 'Abgesagt' : 'Unterbr.')}</span>`;
  // Anpfiff vorbei, aber noch ohne Live-Stand (Quelle hinkt nach): nicht wie ein kommendes Spiel aussehen lassen
  const since = Date.now() - Date.parse(m.utc);
  if (since > 3 * 60 * 1000 && since < 130 * 60 * 1000) return `<span class="fb-st live" title="Anpfiff ${zTime(new Date(m.utc))}, Stand folgt"><i class="live-dot" aria-hidden="true"></i>Läuft</span>`;
  return `<span class="fb-st">${zTime(new Date(m.utc))}</span>`;
}

function goalsHtml(m) {
  const goals = goalsOf(m);
  if (m.st === 'pre') return `<p>Anpfiff ${zTime(new Date(m.utc))} Uhr${m.round ? ` · ${esc(/^\d+$/.test(m.round) ? `${m.round}. Runde` : m.round)}` : ''}</p>`;
  if (!goals) return '<p>Lade Torschützen …</p>';
  if (!goals.length) return `<p>${m.hs || m.as ? 'Keine Angaben zu den Torschützen.' : 'Keine Tore.'}</p>${m.ht ? `<span class="fb-ht">Halbzeit ${esc(m.ht)}</span>` : ''}`;
  const h = goals.filter((g) => g.s === 1), a = goals.filter((g) => g.s === 2);
  // Torschütze antippbar: mit Sportradar-ID direkt (Schweiz), bei Premier/Champions League über die Aufstellung gesucht
  const who = (g) => (g.id ? `<button type="button" class="fb-lu-pl" data-act="fb-player" data-pid="${esc(g.id)}">${esc(g.n)}</button>`
    : hasExtra(m) ? `<button type="button" class="fb-lu-pl" data-act="fb-goal" data-mid="${esc(m.id)}" data-name="${esc(g.n)}">${esc(g.n)}</button>` : esc(g.n));
  return Array.from({ length: Math.max(h.length, a.length) }, (_, i) => `<span>${h[i] ? `<span class="fb-m">${gmin(h[i])}</span>${who(h[i])}` : ''}</span><span class="fb-a">${a[i] ? `${who(a[i])}<span class="fb-m">${gmin(a[i])}</span>` : ''}</span>`).join('')
    + (m.ht ? `<span class="fb-ht">Halbzeit ${esc(m.ht)}</span>` : '');
}

// Premier League: Reiter Tore · Aufstellung · Statistik im aufgeklappten Spiel
const hasExtra = (m) => ['pl', 'ucl', 'efl', 'bl1', 'laliga', 'seriea', 'ligue1', 'chsl', 'chcl'].includes(m.l);
// Torminute; unbekannt (Premier League über FPL nach einem Neustart) = leer
const gmin = (g) => (g.m === '' || g.m == null ? '' : `${esc(g.m)}'`);
// Torschützen pro Seite (1 Heim, 2 Gast) für die Aufstellung: über die Spieler-ID (Sportradar), sonst über den Nachnamen.
// Eigentore zählen nicht, sonst stünde das Tor beim falschen Team.
const plainLast = (n) => String(n || '').replace(/\s*\((Pen\.|Eigentor)\)\s*$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().split(/\s+/).pop() || '';
function scorerMap(m) {
  const sc = { 1: new Map(), 2: new Map() };
  const list = goalsOf(m) || [];
  // Manche Quellen vertauschen Heim und Gast (Teamnamen passen nicht): passt die Verteilung nur vertauscht zum Stand, tauschen
  const c1 = list.filter((g) => g.s === 1).length, c2 = list.length - c1;
  const swap = m.hs != null && (c1 !== m.hs || c2 !== m.as) && c1 === m.as && c2 === m.hs;
  for (const g0 of list) {
    const g = swap ? { ...g0, s: 3 - g0.s } : g0;
    if (/\(Eigentor\)/.test(g.n || '') || !sc[g.s]) continue;
    for (const k of [g.id ? `id:${g.id}` : '', g.n ? `n:${plainLast(g.n)}` : ''].filter(Boolean)) sc[g.s].set(k, (sc[g.s].get(k) || 0) + 1);
  }
  return sc;
}
const goalsBy = (sc, side, id, name) => (id && sc[side].get(`id:${String(id).replace(/^bb:/, '')}`)) || sc[side].get(`n:${plainLast(name)}`) || 0;
// Nationalität aus der Aufstellung (ISO-2 bzw. gb-eng/gb-sct/gb-wls/gb-nir) → Flagge, Name auf Deutsch im Titel
const UK_NAT = { 'gb-eng': ['England', '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}'], 'gb-sct': ['Schottland', '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}'],
  'gb-wls': ['Wales', '\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}'], 'gb-nir': ['Nordirland', '\u{1F1EC}\u{1F1E7}'] };
const regionName = (() => { try { return new Intl.DisplayNames(['de-CH'], { type: 'region' }); } catch { return null; } })();
function natInfo(cc) {
  const c = String(cc || '').toLowerCase();
  if (!/^([a-z]{2}|gb-(eng|sct|wls|nir))$/.test(c)) return null;
  const uk = UK_NAT[c];
  const em = uk ? uk[1] : String.fromCodePoint(...[...c.toUpperCase()].map((ch) => 0x1F1E6 + ch.charCodeAt(0) - 65));
  let name = uk ? uk[0] : c.toUpperCase();
  if (!uk) { try { name = regionName?.of(c.toUpperCase()) || name; } catch { /* unbekannter Code */ } }
  return { em, name };
}
// Gewähltes Team pro Spiel; ohne Wahl das Lieblingsteam, sonst das Heimteam
const lineupSide = new Map();
function lineupHtml(m) {
  const d = detailCache.get(`${m.id}|lineup`);
  if (!d) return '<p class="fb-x-note">Lade Aufstellung …</p>';
  if (!d.available || !d.home || !d.away) return `<p class="fb-x-note">${esc(d.message || 'Keine Aufstellung verfügbar.')}</p>`;
  const sc = scorerMap(m);
  return `<div class="fb-lu">${lineupView({ m, d, side: lineupSide.get(m.id) || (isFavName(m.a) && !isFavName(m.h) ? 'a' : 'h'), men: repCache.get(m.id)?.men, goals: (s, id, n) => goalsBy(sc, s, id, n), logo, nat: natInfo })}
    <p class="fb-x-src">Aufstellung: ${d.src === 'bb' ? 'Big Balls' : d.src === 'goal' ? 'GOAL' : d.src === 'fpl' ? 'Fantasy Premier League' : 'Sportradar'}</p></div>`;
}
function statsHtml(m) {
  let d = detailCache.get(`${m.id}|stats`);
  // Ersatz nach Spielende: Teamwerte aus dem Spielbericht (football-data.co.uk)
  const own = repCache.get(m.id)?.st;
  if (d && !d.available && own) d = { available: true, ...own, final: true, src: 'football-data.co.uk' };
  if (!d) return '<p class="fb-x-note">Lade Statistik …</p>';
  if (!d.available || !d.home || !d.away) return `<p class="fb-x-note">${m.st === 'pre' ? 'Die Live-Statistik erscheint nach Anpfiff.' : 'Live-Statistik für dieses Spiel aktuell nicht verfügbar.'}</p>`;
  const pct = (x) => (x.passes ? Math.round((x.acc / x.passes) * 100) : null);
  const lines = [['Ballbesitz', d.home.poss, d.away.poss, '%'], ['Schüsse', d.home.shots, d.away.shots], ['Aufs Tor', d.home.on, d.away.on], ['Ecken', d.home.corners, d.away.corners],
    ['Fouls', d.home.fouls, d.away.fouls], ['Gelbe Karten', d.home.yellow, d.away.yellow], ['Rote Karten', d.home.red, d.away.red], ['Pässe', d.home.passes, d.away.passes],
    ['Passquote', pct(d.home), pct(d.away), '%'], ['Paraden', d.home.saves, d.away.saves], ['Abseits', d.home.offsides, d.away.offsides], ['Angriffe', d.home.att, d.away.att], ['Gefährliche Angriffe', d.home.datt, d.away.datt]].filter((l) => l[1] != null && l[2] != null && !(l[0] === 'Rote Karten' && !l[1] && !l[2]));
  return `<div class="fb-stats">${lines.map(([n, a, b, u = '']) => { const t = (Number(a) || 0) + (Number(b) || 0), p = t ? Math.round(((Number(a) || 0) / t) * 100) : 50;
    return `<div class="fb-st-row"><span class="v">${esc(a)}${u ? ` ${u}` : ''}</span><span class="n">${esc(n)}</span><span class="v r">${esc(b)}${u ? ` ${u}` : ''}</span><span class="bar"><i style="width:${p}%"></i><i class="b" style="width:${100 - p}%"></i></span></div>`; }).join('')}
    <p class="fb-x-src">Statistik: ${esc(d.src || 'Big Balls')}${d.final || d.ended ? ' · Endstand' : ' · Live'}</p></div>`;
}
function extraHtml(m) {
  const tab = detailTab.get(m.id) || 'goals';
  const seg = `<div class="fb-seg" role="tablist">${[['goals', 'Tore'], ['lineup', 'Aufstellung'], ['stats', 'Statistik']].map(([k, t]) => `<button type="button" role="tab" data-act="fb-tab" data-id="${esc(m.id)}" data-tab="${k}" aria-selected="${tab === k}">${t}</button>`).join('')}</div>`;
  const body = tab === 'lineup' ? lineupHtml(m) : tab === 'stats' ? statsHtml(m) : `<div class="fb-detail fb-detail-in">${goalsHtml(m)}</div>`;
  return `<div class="fb-x">${seg}${body}</div>`;
}
async function loadDetail(m, kind, refresh = false) {
  const k = `${m.id}|${kind}`;
  const cached = detailCache.get(k);
  if (!refresh && cached && (cached.final || cached.available)) return;
  let d = null;
  try {
    const res = await fetch(`${DATA_URL}?fbdetail=${encodeURIComponent(m.id)}&kind=${kind}`, { headers: { apikey: SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(30000) });
    if (res.ok) d = await res.json();
  } catch { /* unten behandelt */ }
  // Fehlschlag oder leere Antwort beim Nachladen: den letzten guten Stand behalten
  if (d?.available || !detailCache.get(k)?.available) detailCache.set(k, d || { available: false, message: 'Gerade nicht erreichbar.' });
  render();
}

function tvHtml(m) {
  if (m.st !== 'pre' && !isLive(m)) return '';
  const t = tvOf(m);
  if (!t.ch && !t.de) return '';
  return `<small class="fb-tv"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 21h8M9 2l3 4 3-4"/></svg>${t.ch && t.ch === t.de ? `<span>${esc(t.ch)}</span>` : `${t.ch ? `<span><abbr title="Schweiz">CH</abbr> ${esc(t.ch)}</span>` : ''}${t.de ? `<span><abbr title="Deutschland">D</abbr> ${esc(t.de)}</span>` : ''}`}</small>`;
}

function row(m, tv = true) {
  const done = m.hs != null && m.as != null;
  const hw = m.st === 'ft' && m.hs > m.as, aw = m.st === 'ft' && m.as > m.hs;
  const ex = open.has(m.id) && !hasPage(m);
  const live = m.st === 'live' || m.st === 'ht';
  return `<button type="button" class="fb-match${live ? ' is-live' : ''}${isFav(m) ? ' fav' : ''}" data-id="${esc(m.id)}" ${hasPage(m) ? 'aria-haspopup="dialog"' : `aria-expanded="${ex}"`}>${status(m)}
    <span class="fb-teams"><span class="fb-t${hw ? ' win' : aw ? ' lose' : ''}${isFavName(m.h) ? ' fav' : ''}">${logo(m.hl)}<span>${esc(m.h)}</span></span>
      <span class="fb-t${aw ? ' win' : hw ? ' lose' : ''}${isFavName(m.a) ? ' fav' : ''}">${logo(m.al)}<span>${esc(m.a)}</span></span>${tv ? tvHtml(m) : ''}</span>
    <span class="fb-sc">${done ? `<span class="${aw ? 'lose' : ''}">${esc(m.hs)}</span><span class="${hw ? 'lose' : ''}">${esc(m.as)}</span>` : ''}</span>
    <span class="fb-chev" aria-hidden="true">›</span></button>${ex ? moreHtml(m) : ''}`;
}
const moreHtml = (m) => (hasExtra(m) ? extraHtml(m) : `<div class="fb-detail">${goalsHtml(m)}</div>`);

// ---------- «Spiele»: dein Spiel als flacher Block in den Farben beider Teams, darunter die Ligen zum Auf- und Zuklappen ----------
function heroHtml(list) {
  if (!list.length) return '';
  const card = (m) => {
    const [h, a] = pair(kitOfName(m.h), kitOfName(m.a)), score = m.hs != null && m.as != null && m.st !== 'pre', on = isLive(m), ex = open.has(m.id) && !hasPage(m), t = tvOf(m);
    const since = Date.now() - Date.parse(m.utc), late = m.st === 'pre' && since > 3 * 60e3 && since < 130 * 60e3;
    const sub = m.st === 'ht' ? 'Halbzeit' : m.st === 'live' ? (m.min ? `${m.min}. Minute` : 'Läuft') : late ? 'Läuft' : m.st === 'ft' ? 'Ende' : m.st === 'off' ? (/cancel/i.test(m.note) ? 'Abgesagt' : /postpon/i.test(m.note) ? 'Verschoben' : 'Unterbrochen') : t.ch || t.de;
    const team = (n, u) => `<span class="fb-hero-t">${logo(u)}<b>${esc(n)}</b></span>`;
    return `<button type="button" class="fb-hero${on ? ' on' : ''}" data-id="${esc(m.id)}" ${hasPage(m) ? 'aria-haspopup="dialog"' : `aria-expanded="${ex}"`} style="--k1:${h[0]};--f1:${h[1]};--k2:${a[0]};--f2:${a[1]}">${team(m.h, m.hl)}<span class="fb-hero-m"><strong>${score ? `${esc(m.hs)}:${esc(m.as)}` : esc(zTime(new Date(m.utc)))}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${team(m.a, m.al)}</button>`;
  };
  const ex = list.filter((m) => open.has(m.id) && !hasPage(m));
  return `<section class="fb-heroes" aria-label="${list.length > 1 ? 'Spiele deiner Teams' : 'Spiel deines Teams'}"><div class="hero-scroll${list.length > 1 ? ' multi' : ''}" data-keep-scroll="fb-hero">${list.map(card).join('')}</div>${ex.map((m) => `<div class="fb-group">${moreHtml(m)}</div>`).join('')}</section>`;
}
// Offen sind von selbst die Premier League, die Super League und die Ligen deiner Teams, an Tagen mit wenig Spielen alle.
// Was du selbst auf- oder zuklappst, bleibt auf diesem Gerät so
const LG_OPEN = new Set(['pl', 'chsl']), FEW = 8;
let lgFold = (() => { try { const v = JSON.parse(store.get('el-fb-fold', '{}')); return v && typeof v === 'object' ? v : {}; } catch { return {}; } })();
const lgPeek = new Set(); // für diesen Besuch geöffnet, weil zu einem Spiel gesprungen wurde
const lgIsOpen = (id, total) => lgPeek.has(id) || (lgFold[id] ?? (total <= FEW || LG_OPEN.has(id) || data.matches.some((m) => m.l === id && isFav(m))));
// Sender der ganzen Liga (gleich bei allen noch nicht beendeten Spielen), sonst leer: dann steht er beim Spiel
function lgTv(list) {
  const all = list.filter((m) => m.st === 'pre' || isLive(m)).map(tvOf), t = all[0];
  return t && all.every((x) => x.ch === t.ch && x.de === t.de) ? t.ch || t.de : '';
}
// all = alle Spiele der Liga an diesem Tag, list = ohne deine und die laufenden, die schon oben stehen
function lgBlock(lg, all, list, total) {
  const tv = lgTv(all), n = `${all.length} ${all.length === 1 ? 'Spiel' : 'Spiele'}`, lives = all.filter(isLive).length, rows = list.map((m) => row(m, !tv)).join('');
  if (lg.id === 'pl') return ligaEntry(all.length ? `${n}${lives ? `, ${lives} live` : ''}${tv ? `, ${tv}` : ''}` : '', rows);
  const on = lgIsOpen(lg.id, total);
  return `<section class="fb-group${on ? '' : ' shut'}"><button type="button" class="fb-fold" data-act="fb-fold" data-id="${esc(lg.id)}" aria-expanded="${on}"><span class="fb-lg" style="--c:${esc(lg.color)}">${esc(lg.short)}</span><span class="nm"><b>${esc(lg.name)}</b>${on && tv ? `<small>${esc(tv)}</small>` : ''}</span><em>${list.length} ${list.length === 1 ? 'Spiel' : 'Spiele'}</em><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></button>${on ? `${rows}${TABLE_LEAGUES.has(lg.id) ? `<button type="button" class="fb-fold-t" data-act="fb-table" data-id="${esc(lg.id)}" aria-haspopup="dialog">Tabelle</button>` : ''}` : ''}</section>`;
}

// Live-Tafel zuoberst: alle laufenden Spiele (unabhängig vom gewählten Tag) als Kacheln, in der Reihenfolge der Ligen.
// In den Ligen darunter stehen sie nicht nochmals
const isLive = (m) => m.st === 'live' || m.st === 'ht';
const livesNow = () => { const at = new Map(orderedLeagues().map((l, i) => [l.id, i]));
  return data.matches.filter((m) => isLive(m) && (!mineOnly || isFav(m))).sort((a, b) => (at.get(a.l) ?? 99) - (at.get(b.l) ?? 99) || a.utc.localeCompare(b.utc) || a.h.localeCompare(b.h)); };
// Neues Tor seit der letzten Anzeige: Die Kachel trägt eine Minute lang die Farbe des Teams
const lastScore = new Map(), newGoal = new Map(), GOAL_MS = 60e3;
function goalSide(m) {
  const now = [Number(m.hs) || 0, Number(m.as) || 0], old = lastScore.get(m.id);
  lastScore.set(m.id, now);
  if (old && (now[0] < old[0] || now[1] < old[1])) newGoal.delete(m.id); // Tor aberkannt
  else if (old && (now[0] > old[0] || now[1] > old[1])) { newGoal.set(m.id, { s: now[0] > old[0] ? 1 : 2, at: Date.now() }); setTimeout(render, GOAL_MS + 500); }
  const g = newGoal.get(m.id);
  return g && Date.now() - g.at < GOAL_MS ? g.s : 0;
}
function liveHtml(up = []) {
  const lives = livesNow().filter((m) => !up.includes(m));
  if (!lives.length) return '';
  const tiles = lives.map((m) => {
    const hs = m.hs ?? 0, as = m.as ?? 0, lg = data.leagues.find((l) => l.id === m.l), ex = open.has(m.id) && !hasPage(m), s = goalSide(m);
    const min = m.st === 'ht' ? 45 : Math.min(90, parseInt(m.min, 10) || 0), last = s && (goalsOf(m) || []).at(-1), [bg, fg] = s ? kitOfName(s === 1 ? m.h : m.a) : [];
    const head = s ? `Tor ${last?.s === s && last.n ? last.n : shortTeam(s === 1 ? m.h : m.a)}` : lg?.name || '';
    const line = (n, u, v) => `<span class="fb-tile-t">${logo(u)}<span>${esc(shortTeam(n))}</span><b>${esc(v)}</b></span>`;
    return `<button type="button" class="fb-tile${s ? ' goal' : ''}" data-id="${esc(m.id)}" ${hasPage(m) ? 'aria-haspopup="dialog"' : `aria-expanded="${ex}"`} aria-label="${esc(`${s ? `${head}. ` : ''}${m.h} ${hs}, ${m.a} ${as}, ${m.st === 'ht' ? 'Halbzeit' : m.min ? `${m.min}. Minute` : 'läuft'}${lg ? `, ${lg.name}` : ''}`)}"${s ? ` style="--k:${bg};--f:${fg}"` : ''}>
      <span class="fb-tile-h"><span>${esc(head)}</span><b>${m.st === 'ht' ? 'HZ' : m.min ? `${esc(m.min)}'` : 'Live'}</b></span>${line(m.h, m.hl, hs)}${line(m.a, m.al, as)}
      <span class="fb-tile-p"><i style="width:${Math.round(min / 0.9)}%"></i></span></button>${ex ? `<div class="fb-group fb-tile-x">${moreHtml(m)}</div>` : ''}`;
  }).join('');
  return `<section class="fb-live" aria-label="Live-Spiele"><div class="fb-live-head"><b><i class="live-dot" aria-hidden="true"></i>Live</b><small>${lives.length} ${up.some(isLive) ? (lives.length === 1 ? 'weiteres Spiel' : 'weitere Spiele') : lives.length === 1 ? 'Spiel' : 'Spiele'}</small></div>
    <div class="fb-tiles">${tiles}</div></section>`;
}

// Konferenz: die letzten Tore aller laufenden Spiele, neustes zuoberst (Zeit = Anpfiff + Minute, nach der Pause 15 Minuten mehr)
function tickerHtml(lives) {
  const rows = [];
  for (const m of lives) {
    const sc = [0, 0];
    for (const g of goalsOf(m) || []) {
      sc[g.s === 1 ? 0 : 1] += 1;
      const [min, extra = 0] = String(g.m).split('+').map((x) => Number(x) || 0);
      rows.push({ m, g, sc: [...sc], at: Date.parse(m.utc) + (min + extra + (min > 45 ? 15 : 0)) * 60e3 });
    }
  }
  if (!rows.length) return '';
  rows.sort((a, b) => b.at - a.at);
  return `<div class="fb-group fb-ticker"><div class="fb-g-head"><b>Letzte Tore</b><small>alle laufenden Spiele</small></div>${rows.slice(0, 5).map((r, i) => {
    const team = r.g.s === 1 ? r.m.h : r.m.a;
    return `<button type="button" class="fb-tick${i === 0 ? ' new' : ''}" data-act="fb-live" data-id="${esc(r.m.id)}"><span class="fb-tick-min">${gmin(r.g) || '⚽'}</span>${logo(r.g.s === 1 ? r.m.hl : r.m.al)}
      <span class="fb-tick-who"><b>${esc(r.g.n || team)}</b><small>${esc(r.m.h)} – ${esc(r.m.a)}</small></span><span class="fb-tick-sc">${r.sc[0]}:${r.sc[1]}</span></button>`;
  }).join('')}</div>`;
}

let srcOpen = false;
// Leerer Tag: sagen, wann es weitergeht, und direkt dorthin springen
function emptyDayHtml(keys, byDay) {
  const next = keys.find((k) => k > sel && byDay[k]?.length);
  if (!next) return '<p class="fb-empty">An diesem Tag keine Spiele.</p>';
  const d = new Date(`${next}T12:00:00`), n = byDay[next].length;
  return `<div class="fb-emptybox"><b>An diesem Tag keine Spiele</b><p>Nächster Spieltag: ${esc(dayLabel(next))}, ${d.getDate()}. ${MON[d.getMonth()]} mit ${n} ${n === 1 ? 'Spiel' : 'Spielen'}.</p>
    <button type="button" class="fb-go" data-act="fb-goto-day" data-d="${esc(next)}">Zu ${esc(dayLabel(next))}</button></div>`;
}
// Handy: unter den Spielen des Tages deine Teams (nächstes Spiel, letztes Resultat) und ein Tabellenausschnitt rund um sie.
// Am Bildschirm steht beides in den Spalten daneben.
const MOBILE_TABLES = 3;
function mobileExtraHtml() {
  const names = FAV ? [...FAV.values()] : [];
  if (!names.length || !data) return '';
  const now = Date.now();
  const when = (m) => `${dayLabel(zDate(new Date(m.utc)))} ${zTime(new Date(m.utc))}`;
  const cards = [], lgs = [];
  for (const n of names) {
    const k = n.toLowerCase(), list = data.matches.filter((m) => m.h.toLowerCase() === k || m.a.toLowerCase() === k);
    const next = list.filter((m) => m.st === 'pre' && Date.parse(m.utc) > now).sort((a, b) => a.utc.localeCompare(b.utc))[0];
    const last = list.filter((m) => m.st === 'ft' && m.hs != null && m.as != null).sort((a, b) => b.utc.localeCompare(a.utc))[0];
    // Liga des Teams für den Tabellenausschnitt: die eigene Meisterschaft vor der Champions League
    const own = list.filter((m) => TABLE_LEAGUES.has(m.l)).map((m) => m.l), dom = own.find((l) => l !== 'ucl') || own[0];
    if (dom && !lgs.includes(dom)) lgs.push(dom);
    if (!next && !last) continue;
    const home = (m) => m.h.toLowerCase() === k, opp = (m) => (home(m) ? m.a : m.h);
    let res = '';
    if (last) { const us = home(last) ? last.hs : last.as, them = home(last) ? last.as : last.hs; res = `<em class="${us > them ? 'w' : us < them ? 'l' : 'd'}">${us > them ? 'S' : us < them ? 'N' : 'U'} ${us}:${them}</em>`; }
    cards.push(`<button type="button" class="fb-mine-c" data-act="fb-goto-m" data-id="${esc((next || last).id)}"><b>${esc(n)}</b>${next ? `<small>${esc(when(next))}<br>${home(next) ? 'gegen' : 'bei'} ${esc(opp(next))}</small>` : '<small>kein Spiel geplant</small>'}${res}</button>`);
  }
  const order = orderedLeagues().map((l) => l.id);
  const tables = lgs.sort((a, b) => order.indexOf(a) - order.indexOf(b)).slice(0, MOBILE_TABLES).map((id) => {
    const d = leagueCache.get(`${id}|table`), lg = data.leagues.find((l) => l.id === id);
    if (!d) { fetchLeague(id, 'table').then((ok) => { if (ok) render(); }); return ''; }
    if (!d.available || !d.rows?.length) return '';
    const rows = liveTable(id, d) || d.rows;
    const idx = rows.map((r, i) => (isFavName(r.team) ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return '';
    const show = new Set(idx.flatMap((i) => [i - 1, i, i + 1]).filter((i) => i >= 0 && i < rows.length));
    let prev = -1, out = '';
    for (const i of [...show].sort((a, b) => a - b)) {
      if (prev >= 0 && i > prev + 1) out += '<p class="fb-mini-gap" aria-hidden="true">⋯</p>';
      const r = rows[i];
      out += `<div class="fb-mini-r${isFavName(r.team) ? ' me' : ''}"><span>${esc(r.rank)}.</span><span>${esc(r.team)}${isFavName(r.team) ? ' ★' : ''}${r.live && r.old !== r.rank ? ` <i class="${r.old > r.rank ? 'up' : 'down'}">${r.old > r.rank ? '▲' : '▼'}</i>` : ''}</span><span>${esc(r.p)}</span><span>${esc(r.pts)}</span></div>`;
      prev = i;
    }
    return `<section class="fb-mini"><div class="fb-mini-h"><span class="fb-lg" style="--c:${esc(lg?.color || '#555')}">${esc(lg?.short || '')}</span><b>${esc(lg?.name || id)}</b><button type="button" data-act="fb-table" data-id="${esc(id)}" aria-haspopup="dialog">Ganze Tabelle ›</button></div>
      <div class="fb-mini-r hd" aria-hidden="true"><span>#</span><span>Team</span><span>Sp</span><span>Pkt</span></div>${out}</section>`;
  }).join('');
  return `${cards.length ? `<div class="fb-mine-h"><b>Deine Teams</b><button type="button" data-act="fb-fav" aria-haspopup="dialog">Ändern</button></div><div class="fb-mine">${cards.join('')}</div>` : ''}${tables}`;
}
// Ligawahl für Tabellen: wischbare Leiste mit Kürzel und Namen (Handy-Blatt und rechte Spalte)
const lgChips = (cur, act) => `<div class="fb-lgchips" role="tablist" aria-label="Liga wählen">${orderedLeagues().filter((l) => TABLE_LEAGUES.has(l.id)).map((l) => `<button type="button" role="tab" data-act="${act}" data-id="${esc(l.id)}" aria-selected="${l.id === cur}"><span class="fb-lg" style="--c:${esc(l.color)}">${esc(l.short)}</span>${esc(l.name)}</button>`).join('')}</div>`;
const centerChip = (root) => { const box = root?.querySelector('.fb-lgchips'), b = box?.querySelector('[aria-selected="true"]'); if (box && b) box.scrollLeft = b.offsetLeft - box.clientWidth / 2 + b.clientWidth / 2; };
// ---------- Seiten über der Liste: Spielbericht, Team, Spieler. Jede hat einen Eintrag im Verlauf (Zurück-Taste und Wischen gehen eine Seite zurück) ----------
let repHtml = '', pageKey = 0, afterBack = null;
const pageTop = new Map(); // Eintrag im Verlauf → Scrollstand
const plCache = new Map(); // «team:Liverpool» | «pl:494595» | «car:494595» → { d, at }
const PAGE_TTL = 10 * 60 * 1000;
const pageId = (p) => `${p.t}:${p.id}`;
const pageUrl = (p) => (p.t === 'rep' ? `?m=${encodeURIComponent(p.id)}` : p.t === 'lg' ? '?liga=pl' : p.t === 'team' ? `?team=${encodeURIComponent(p.id)}` : p.n ? `?spieler=${encodeURIComponent(p.n)}&bei=${encodeURIComponent(p.teams)}` : `?spieler=${encodeURIComponent(p.id)}`);
const repGame = () => (page?.t === 'rep' ? data?.matches.find((x) => x.id === page.id) : null);
// Spiel einer Team- oder Spielerseite in der Übersicht suchen (nur dort gibt es den Bericht): gleiche Zeit, passendes Team
const clubName = (n) => String(n || '').replace(/^AFC /, '').toLowerCase();
const gameAt = (g) => data?.matches.find((m) => m.l === 'pl' && Math.abs(Date.parse(m.utc) - Date.parse(g.utc)) < 40 * 60 * 1000 && clubName(g.home ? m.a : m.h).startsWith(clubName(g.o)));
function fixture(g, inner, cls, label = '') {
  const m = gameAt(g), at = label ? ` aria-label="${esc(label)}"` : '';
  return m && hasPage(m) ? `<button type="button" class="${cls}"${at} data-act="rep-open" data-id="${esc(m.id)}">${inner}</button>` : `<div class="${cls}"${label ? ` role="img"${at}` : ''}>${inner}</div>`;
}
// Wappen zu einem Vereinsnamen aus Wikipedia: gleicher Name ohne «FC», «1.» usw. in der Übersicht, sonst der einzige Name, der so beginnt.
// «Borussia Dortmund II» bekommt so kein Wappen der ersten Mannschaft
const clubKey = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !/^(fc|afc|cf|sc|sv|ac|as|1)$/.test(w)).join(' ');
function clubLogo(name) {
  const want = clubKey(name), all = new Map();
  if (!want) return '';
  for (const m of data?.matches || []) for (const [n, u] of [[m.h, m.hl], [m.a, m.al]]) if (u && !all.has(clubKey(n))) all.set(clubKey(n), u);
  const near = [...all.keys()].filter((k) => k.startsWith(`${want} `));
  const u = all.get(want) || (near.length === 1 && want.length > 4 ? all.get(near[0]) : '');
  return LOGO_OK.test(u || '') ? u : '';
}
function careerTab(p, d) {
  const w = plCache.get(`car:${d.p.code}`)?.d, bb = page.pid ? playerCache.get(page.pid) : null;
  if (!w) return '<section class="rp-card"><p class="rp-note">Lade Karriere …</p></section>';
  const transfers = bb?.transfers?.length ? careerHtml({ career: [], transfers: bb.transfers }) : '';
  return careerCards({ d, career: w.career?.length ? w.career : bb?.career || [], height: w.height || bb?.height, place: w.place, land: natInfo(d.p.cc), logoOf: clubLogo }) + (transfers ? `<section class="rp-card">${transfers}</section>` : '')
    + `<p class="rp-src">Quellen: Premier League, Wikipedia${transfers ? ', Big Balls' : ''}. Vereine: nur Ligaspiele.</p>`;
}
function pageHtml() {
  if (page.t === 'lg') return leagueBody();
  if (page.t === 'team') return teamHtml({ name: page.id, d: plCache.get(pageId(page))?.d, tab: page.tab, fixture });
  if (page.t === 'pl') {
    const d = plCache.get(pageId(page))?.d;
    return playerPage({ d, name: page.n || page.label, team: page.team, tab: page.tab, fixture, career: page.tab === 'career' && d?.available ? careerTab(page, d) : '', land: d?.p ? natInfo(d.p.cc)?.name : '', age: d?.p?.birth ? ageOf(d.p.birth) : null });
  }
  const m = repGame(), tab = page.tab;
  const bg = currentTheme() === 'dark' ? '#264534' : '#eef5f0'; // --card in fussball.css
  if (!hasReport(m)) return previewHtml({ m, d: plCache.get(`prev:${m.id}`)?.d, tab, bg, logo, lineup: tab === 'lineup' ? lineupHtml(m) : '' });
  return reportHtml({ m, rep: repCache.get(m.id) || null, goals: goalsOf(m), stats: detailCache.get(`${m.id}|stats`), tab, bg, logo, lineup: tab === 'lineup' ? lineupHtml(m) : '', statsBody: tab === 'stats' ? statsHtml(m) : '' });
}
function renderPage() {
  let el = $('#fbRep');
  if (!page || (page.t === 'rep' && !repGame())) { if (el) { el.remove(); document.body.classList.remove('fb-rep-open'); document.querySelectorAll('.fb, .fb-tabs').forEach((x) => { x.inert = false; }); } repHtml = ''; return; }
  const html = pageHtml();
  if (!el) {
    el = document.createElement('div'); el.id = 'fbRep'; el.className = 'rp'; el.tabIndex = -1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'repTitle');
    document.body.appendChild(el); document.body.classList.add('fb-rep-open');
    document.querySelectorAll('.fb, .fb-tabs').forEach((x) => { x.inert = true; });
    repHtml = '';
  }
  const pd = page.t === 'rep' ? null : plCache.get(pageId(page))?.d, g = page.t === 'rep' && repGame();
  if (page.t === 'lg') el.classList.remove('tint'); // die Liga bleibt im Grün des Bereichs
  else if (g) tint(el, kitOfName(g.h), kitOfName(g.a)); else tint(el, kitOfName(page.t === 'team' ? pd?.n || page.id : pd?.team?.n || page.team));
  if (html === repHtml) return;
  repHtml = html;
  const cur = el.contains(document.activeElement) ? document.activeElement.closest('[data-act]') : null, top = el.scrollTop, side = el.querySelector('.lg-jump')?.scrollLeft || 0;
  const back = cur && `[data-act="${cur.dataset.act}"]${['tab', 'name', 'code', 'team', 'id', 'dir', 'to'].map((k) => (cur.dataset[k] ? `[data-${k}="${CSS.escape(cur.dataset[k])}"]` : '')).join('')}`;
  el.innerHTML = html; el.scrollTop = top;
  const bar = el.querySelector('.lg-jump'); if (bar) bar.scrollLeft = side;
  if (back) el.querySelector(back)?.focus({ preventScroll: true });
}
async function getPage(query) {
  try {
    const res = await fetch(`${DATA_URL}?${query}`, { headers: { apikey: SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(30000) });
    const d = await res.json();
    return res.ok && d?.v === 1 ? d : null; // ältere Funktion ohne diese Abfrage: antwortet mit der Übersicht
  } catch { return null; } // Netz oder Zeitüberschreitung
}
async function loadReport(m) {
  if (repCache.get(m.id)?.final || loadReport.busy.has(m.id)) return;
  loadReport.busy.add(m.id);
  const d = await getPage(`fbreport=${encodeURIComponent(m.id)}`);
  loadReport.busy.delete(m.id);
  // Fehler: einen früheren Stand behalten, sonst die Karten ohne Daten weglassen
  if (d) repCache.set(m.id, d); else if (!repCache.has(m.id)) repCache.set(m.id, { available: false });
  renderPage();
}
loadReport.busy = new Set();
// Team, Spieler oder Karriere laden; liefert die Daten (null = nicht erreichbar)
async function loadPl(key, query) {
  const hit = plCache.get(key);
  if (hit?.d?.available && Date.now() - hit.at < PAGE_TTL) return hit.d;
  const d = await getPage(query);
  if (d || !hit?.d?.available) plCache.set(key, { d: d || { available: false }, at: Date.now() });
  return plCache.get(key).d;
}
// Vorschau vor dem Anpfiff; die Aufstellung erst, wenn ihr Reiter offen ist
async function loadPreview(m, tab) {
  if (tab === 'lineup') loadDetail(m, 'lineup');
  await loadPl(`prev:${m.id}`, `fbpreview=${encodeURIComponent(m.id)}`);
  if (page?.id === m.id) renderPage();
}
async function loadPage() {
  const p = page;
  if (p.t === 'lg') { await loadLiga(); return; }
  if (p.t === 'rep') {
    const m = repGame(); if (!m) return;
    if (!hasReport(m)) { await loadPreview(m, p.tab); return; }
    loadReport(m);
    if (!m.goals) loadGoals(m);
    loadDetail(m, 'stats', isLive(m));
    if (p.tab === 'lineup') loadDetail(m, 'lineup');
    return;
  }
  if (p.t === 'team') { await loadPl(pageId(p), `fbteam=${encodeURIComponent(p.id)}`); if (page === p) renderPage(); return; }
  const d = await loadPl(pageId(p), p.n ? `fbstats=1&n=${encodeURIComponent(p.n)}&teams=${encodeURIComponent(p.teams)}` : `fbstats=${encodeURIComponent(p.id)}`);
  if (page !== p) return;
  // Kein Profil aus FPL: das bisherige Blatt zeigen
  if (!d.available && (p.pid || p.mid)) { plCache.delete(pageId(p)); afterBack = () => (p.pid ? openPlayer(p.pid) : openScorer(p.mid, p.n)); closePage(); return; }
  renderPage();
  if (p.tab === 'career' && d.available) {
    await Promise.all([loadPl(`car:${d.p.code}`, `fbstats=${d.p.code}&career=1`), p.pid ? fetchPlayer(p.pid) : null]);
    if (page === p) renderPage();
  }
}
// p = { t: 'rep' | 'team' | 'pl', id, tab, … }; push = false: Adresse steht schon (Mitteilung, Link)
function openPage(p, push = true) {
  const el0 = $('#fbRep'); if (el0) pageTop.set(pageKey, el0.scrollTop);
  if (sheet) { sheet = null; renderSheet(); }
  page = p; pageKey = Date.now() + Math.random();
  if (push) history.pushState({ page, k: pageKey }, '', pageUrl(p)); else history.replaceState({ page, k: pageKey, first: true }, '', pageUrl(p));
  renderPage();
  const el = $('#fbRep'); if (!el) return;
  el.scrollTop = 0; el.focus({ preventScroll: true });
  loadPage();
}
const openReport = (m, tab = 'report', push = true) => openPage({ t: 'rep', id: m.id, tab }, push);
const openTeam = (name) => openPage({ t: 'team', id: name, tab: 'main' });
function closePage() {
  if (history.state?.page && !history.state.first) { history.back(); return; } // popstate zeigt die vorherige Seite
  history.replaceState(null, '', location.pathname); showPage(null);
}
function showPage(p, k = 0) {
  const old = page, el0 = $('#fbRep'); if (el0) pageTop.set(pageKey, el0.scrollTop);
  page = p; pageKey = k; renderPage();
  const el = $('#fbRep');
  if (el) { el.scrollTop = pageTop.get(k) || 0; el.focus({ preventScroll: true }); loadPage(); }
  else if (old?.t === 'rep') gameEl(old.id)?.focus({ preventScroll: true });
  const next = afterBack; afterBack = null; next?.();
}
addEventListener('popstate', () => {
  if (sheet) { sheet = null; renderSheet(); }
  showPage(history.state?.page || null, history.state?.k);
});
// Spieler aus einer Aufstellung der Premier League: Name und Team für die Suche bei FPL
function plPlayer(pid) {
  for (const m of data?.matches || []) {
    if (m.l !== 'pl') continue;
    const d = detailCache.get(`${m.id}|lineup`);
    for (const [t, team] of [[d?.home, m.h], [d?.away, m.a]]) {
      const i = (t?.benchIds || []).indexOf(pid), n = (t?.start || []).find((x) => x.id === pid)?.n || (i >= 0 ? t.bench[i] : '');
      if (n) return { n, team };
    }
  }
  return null;
}
function openLineupPlayer(pid, code, label) {
  const p = plPlayer(pid);
  // Foto-Nummer bekannt (Premier League): direkt zum Profil, ohne Suche über den Namen
  if (Number(code)) openPage({ t: 'pl', id: String(Number(code)), tab: 'main', label: p?.n || String(label || '').replace(/^Profil /, '').split(',')[0], team: p?.team, pid: /^bb:(?!null)/.test(pid) ? pid : undefined });
  else if (p) openPage({ t: 'pl', id: `${p.n}|${p.team}`, tab: 'main', n: p.n, teams: p.team, team: p.team, pid }); else openPlayer(pid);
}

// ---------- «Meine»: Team-Leiste und Ansicht eines Teams (Darstellung aus meinsport/partien.js) ----------
const plOf = (name) => plCache.get(pageId({ t: 'team', id: name }))?.d;
function myTeams() {
  const names = [...(FAV?.values() || [])], lg = new Map(data.leagues.map((l) => [l.id, l.name])), known = new Map(allTeams().map((t) => [t.n.toLowerCase(), t])), logos = new Map([...known.values()].map((t) => [t.n, t.logo]));
  const all = data.matches.filter((m) => m.st !== 'off' && isFav(m)).map((m) => ({ sport: 'f', id: m.id, l: m.l, utc: m.utc, at: Date.parse(m.utc), st: isLive(m) ? 'live' : m.st, h: m.h, a: m.a, hl: LOGO_OK.test(m.hl || '') ? m.hl : '', al: LOGO_OK.test(m.al || '') ? m.al : '', hs: m.hs, as: m.as, lg: lg.get(m.l) || '', href: `?m=${encodeURIComponent(m.id)}` }));
  for (const n of names) { const d = plOf(n); if (d?.available) addSeason(all, { ...d, n }, logos, ''); }
  all.sort((x, y) => x.at - y.at);
  return names.map((n) => { const key = n.toLowerCase(); return teamInfo({ sport: 'f', key, is: (g, home) => (home ? g.h : g.a).toLowerCase() === key, fallback: { n, lg: lg.get(known.get(key)?.l), logo: known.get(key)?.logo }, kit: kitOfName }, all); }).sort((x, y) => x.order - y.order);
}
function myRank(g, home) {
  const d = leagueCache.get(`${g.l}|table`), r = d?.available && d.rows?.length ? rowOf(liveTable(g.l, d) || d.rows, home ? g.h : g.a) : null;
  return r ? { rank: r.rank, rec: `${r.pts} Pkt` } : null;
}
function myTeamHtml(t) {
  const d = plOf(t.name), pl = d?.available ? d : null, now = Date.now();
  // Läuft gerade (oder der Anpfiff ist vorbei und der Stand folgt noch): das Spiel wie in der Liste zuoberst
  const on = data.matches.filter((m) => [m.h, m.a].some((x) => x.toLowerCase() === t.key) && (isLive(m) || (m.st === 'pre' && Date.parse(m.utc) <= now && now - Date.parse(m.utc) < 130 * 60 * 1000)));
  const h = { esc, crest, hidden: () => false, gkey: (g) => g.id, favSide: (g) => [isFavName(g.h), isFavName(g.a)], dayKey, hhmm, whenText, tvText: (g) => (g.st === 'ft' ? '' : tvOf(g).ch), rankOf: myRank, fb: '' };
  const page = { ...t, href: pl ? `?team=${encodeURIComponent(t.name)}` : '', hrefText: 'Ganze Teamseite öffnen' };
  return `${on.length ? `<section class="fb-group">${on.map(row).join('')}</section>` : ''}${teamPage(h, page, { pl, heroes: new Set() })}`;
}
// Saison (Premier League) und Tabellen zum gewählten Team holen
async function loadMine() {
  const t = mineOnly && data && mineTeam !== 'all' && myTeams().find((x) => x.v === mineTeam);
  if (!t) return;
  const show = () => { if (mineOnly && mineTeam === t.v) render(); };
  const lgs = [...new Set(t.mine.map((g) => g.l))].filter((l) => TABLE_LEAGUES.has(l)), had = plOf(t.name);
  await Promise.all([...lgs.map((l) => fetchLeague(l, 'table').then((ok) => { if (ok) show(); })),
    lgs.includes('pl') ? loadPl(pageId({ t: 'team', id: t.name }), `fbteam=${encodeURIComponent(t.name)}`).then((d) => { if (d !== had) show(); }) : null]);
}
// «Tabellen» und die rechte Spalte zeigen die Liga des gewählten Teams, ohne Team wieder die übliche
function mineTable() {
  const l = mineOnly && data && mineTeam !== 'all' ? myTeams().find((x) => x.v === mineTeam)?.l : '';
  tableLg = TABLE_LEAGUES.has(l) ? l : '';
}
function setMine(v) {
  mineTeam = v; open.clear();
  mineTable(); render(); loadMine(); scrollTo({ top: 0 }); centerTeam($('#fbTeams'));
}
function drawTeams() {
  const box = $('#fbTeams'), teams = mineOnly && data ? myTeams() : [];
  if (!teams.some((t) => t.v === mineTeam) && teams.length) mineTeam = 'all';
  const html = mineOnly && data ? `${stripHtml(mineTeam, teams, '<b>Alle</b>')}<button type="button" class="ms-add" data-act="fb-fav" aria-haspopup="dialog" aria-label="Teams hinzufügen oder entfernen" title="Teams ändern">${ADD_ICON}</button>` : '';
  box.hidden = !html;
  // Nur bei einer Änderung neu zeichnen: Fokus und Scrollstand bleiben beim Nachladen
  if (drawTeams.html !== html) { const x = box.scrollLeft, v = box.contains(document.activeElement) && document.activeElement.dataset.v; box.innerHTML = drawTeams.html = html; box.scrollLeft = x; if (v) box.querySelector(`[data-v="${CSS.escape(v)}"]`)?.focus({ preventScroll: true }); }
  return teams.find((t) => t.v === mineTeam);
}

// «Meine» ohne gewähltes Team: heute, danach die nächsten und die letzten Spiele aller deiner Teams
function mineRow(m) {
  const home = isFavName(m.h), own = home ? m.h : m.a, k = zDate(new Date(m.utc)), d = new Date(`${k}T12:00:00`), done = m.st === 'ft' && m.hs != null && m.as != null, ex = open.has(m.id) && !hasPage(m);
  const diff = done ? (home ? m.hs - m.as : m.as - m.hs) : 0, tv = tvOf(m);
  const info = [`${own} ${home ? 'zu Hause' : 'auswärts'}`, done ? (diff > 0 ? 'Sieg' : diff < 0 ? 'Niederlage' : 'Unentschieden') : zTime(new Date(m.utc)), done ? '' : tv.ch || tv.de].filter(Boolean).join(', ');
  return `<button type="button" class="fb-match fb-nx" data-id="${esc(m.id)}" ${hasPage(m) ? 'aria-haspopup="dialog"' : `aria-expanded="${ex}"`}><span class="nx-d">${esc(dayLabel(k))}<br>${d.getDate()}. ${MON[d.getMonth()]}</span>${logo(home ? m.al : m.hl)}<span class="nx-t"><b>${esc(home ? m.a : m.h)}</b><small>${esc(info)}</small></span><strong>${done ? `${esc(m.hs)}:${esc(m.as)}` : ''}</strong>${logo(home ? m.hl : m.al)}</button>${ex ? moreHtml(m) : ''}`;
}
function mineHtml() {
  if (!FAV?.size) return '<div class="fb-emptybox"><b>Noch keine Teams gewählt</b><p>Wähle deine Teams, dann stehen hier ihre Spiele.</p><button type="button" class="fb-go" data-act="fb-fav" aria-haspopup="dialog">Teams wählen</button></div>';
  const today = zDate(new Date()), day = (m) => zDate(new Date(m.utc)), all = data.matches.filter(isFav).sort((a, b) => a.utc.localeCompare(b.utc));
  const now = all.filter((m) => isLive(m) || day(m) === today), next = all.filter((m) => m.st === 'pre' && day(m) > today).slice(0, 8), last = all.filter((m) => m.st === 'ft' && day(m) < today).reverse().slice(0, 5);
  const box = (t, l) => (l.length ? `<section class="fb-group"><h2 class="nx-h">${t}</h2>${l.map(mineRow).join('')}</section>` : '');
  return `${now.length ? `<h2 class="nx-h top">Heute</h2>${heroHtml(now)}` : ''}${box('Als Nächstes', next)}${box('Zuletzt', last)}` || '<p class="fb-empty">In den nächsten zwei Wochen keine Spiele deiner Teams.</p>';
}

function render() {
  renderPage();
  const days = $('#fbDays'), list = $('#fbList');
  if (!data) { days.innerHTML = ''; list.innerHTML = `<p class="fb-empty">${esc(error || 'Lade Spiele …')}</p>`; return; }
  const team = drawTeams();
  days.hidden = mineOnly;
  // Verschobene Spiele ohne neues Datum stehen bei Sportradar mit dem alten Termin: nach 2 Tagen ausblenden
  const matches = data.matches.filter((m) => !(m.st === 'off' && Date.now() - Date.parse(m.utc) > 2 * 864e5));
  const byDay = {};
  for (const m of matches) (byDay[zDate(new Date(m.utc))] ||= []).push(m);
  const keys = Object.keys(byDay).sort();
  const today = zDate(new Date());
  if (!sel || !byDay[sel]) sel = keys.find((k) => k >= today) || keys.at(-1) || today;
  days.innerHTML = keys.map((k) => { const d = new Date(`${k}T12:00:00`), live = byDay[k].some((m) => m.st === 'live' || m.st === 'ht');
    return `<button type="button" class="fb-day${live ? ' has-live' : ''}" data-d="${k}" aria-pressed="${k === sel}"><small>${dayLabel(k)}</small><b>${d.getDate()}. ${MON[d.getMonth()]}</b><i>${byDay[k].length} ${byDay[k].length === 1 ? 'Spiel' : 'Spiele'}</i></button>`; }).join('');
  const cur = days.querySelector('[aria-pressed="true"]');
  if (cur && !days.dataset.scrolled) { days.scrollLeft = cur.offsetLeft - days.clientWidth / 2 + cur.clientWidth / 2; days.dataset.scrolled = '1'; }

  const dayMs = (byDay[sel] || []).sort((a, b) => a.utc.localeCompare(b.utc) || a.h.localeCompare(b.h));
  if (focusLg && !dayMs.some((m) => m.l === focusLg)) focusLg = '';
  const lgOnly = DASH.matches ? focusLg : '';
  const ms = lgOnly ? dayMs.filter((m) => m.l === lgOnly) : dayMs;
  // Oben stehen die Spiele deiner Teams; die nach einer Liga gefilterte Liste (Laptop) zeigt alles in der Liste
  const up = lgOnly ? [] : ms.filter(isFav), groups = [];
  for (const lg of orderedLeagues()) {
    const l = ms.filter((m) => m.l === lg.id);
    if (l.length) groups.push({ ...lg, sub: l[0].round ? (/^\d+$/.test(l[0].round) ? `${l[0].round}. Runde` : l[0].round) : lg.country, list: l });
  }
  const head = (g) => {
    const inner = `<span class="fb-lg" style="--c:${esc(g.color)}">${esc(g.short)}</span><b>${esc(g.name)}</b><small>${esc(g.sub || '')}</small>`;
    return TABLE_LEAGUES.has(g.id)
      ? `<button type="button" class="fb-g-head fb-g-link" data-act="fb-table" data-id="${esc(g.id)}" aria-haspopup="dialog">${inner}<span class="fb-g-more">Tabelle ›</span></button>`
      : `<div class="fb-g-head">${inner}</div>`;
  };
  const plain = () => groups.map((g) => `<section class="fb-group">${head(g)}${g.list.map((m) => row(m)).join('')}</section>`).join('') || emptyDayHtml(keys, byDay);
  const blocks = () => (groups.some((g) => g.id === 'pl') ? '' : ligaEntry()) + groups.map((g) => { const rest = g.list.filter((m) => !up.includes(m) && !isLive(m)); return rest.length || g.id === 'pl' ? lgBlock(g, g.list, rest, ms.length) : ''; }).join('') + (groups.length ? '' : emptyDayHtml(keys, byDay));
  const keep = new Map([...list.querySelectorAll('[data-keep-scroll]')].map((x) => [x.dataset.keepScroll, x.scrollLeft]));
  const board = team || mineOnly || lgOnly ? '' : liveHtml(up);
  const body = team ? myTeamHtml(team) : mineOnly ? mineHtml() : lgOnly ? (lgOnly === 'pl' ? ligaEntry() : '') + plain() : heroHtml(up) + board + (board && ms.some((m) => !up.includes(m) && !isLive(m)) ? '<div class="fb-live-head"><b>Weitere Spiele</b></div>' : '') + blocks() + (DASH.matches ? '' : tickerHtml(livesNow()) + mobileExtraHtml());
  const bad = data.leagues.filter((lg) => lg.status !== 'ok' && lg.status !== 'nokey');
  list.innerHTML = `${staleNote ? `<p class="notice fb-stale">${esc(staleNote)}</p>` : ''}${body}${bad.length ? `<p class="fb-quiet">Zurzeit keine neuen Daten: ${esc(bad.map((lg) => lg.name).join(', '))}.</p>` : ''}`;
  for (const x of list.querySelectorAll('[data-keep-scroll]')) x.scrollLeft = keep.get(x.dataset.keepScroll) || 0;
  renderDash(dayMs, matches);
  const src = 'Big Balls · Premier League live: FPL · Bundesliga 2: OpenLigaDB · Schweiz: GOAL API · Championship: Sportradar';
  $('#fbFoot').innerHTML = `${data.paused ? 'Live-Stände pausiert, das Tageslimit der Datenquelle ist erreicht. ' : ''}Stand ${esc(zTime(new Date(data.updated)))} · <button type="button" class="fb-src-btn" data-act="fb-src" aria-expanded="${srcOpen}">Quellen</button>${srcOpen ? `<span class="fb-src"> ${esc(src)}</span>` : ''}`;
}

// ---------- Desktop-Dashboard: Spalten links und rechts ----------
const LEAGUE_TTL = 30 * 60 * 1000;
const leagueBusy = new Set();
// Tabelle oder Torschützen laden (Blatt und Dashboard teilen sich den Speicher; am Desktop bleibt die Seite lange offen, darum nach 30 Minuten frisch)
async function fetchLeague(id, tab) {
  const k = `${id}|${tab}`, have = leagueCache.get(k);
  if ((have && Date.now() - have.at < LEAGUE_TTL) || leagueBusy.has(k)) return false;
  leagueBusy.add(k);
  try {
    const res = await fetch(`${DATA_URL}?fbleague=${encodeURIComponent(id)}&kind=${tab}`, { headers: { apikey: SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(30000) });
    leagueCache.set(k, { ...(await res.json()), at: Date.now() });
  } catch { leagueCache.set(k, have?.available ? { ...have, at: Date.now() } : { available: false, at: Date.now() }); } // alter Stand bleibt; nächster Versuch erst nach der Frist
  leagueBusy.delete(k);
  return true;
}
const countOf = (n) => `<small>${n}</small>`;
function sideLeftHtml(dayMs, matches) {
  const lgBtn = (lg, n) => `<button type="button" class="fb-nav-i" data-act="fb-dash-pick" data-id="${esc(lg.id)}"${focusLg === lg.id ? ' aria-current="true"' : ''}><span class="fb-lg" style="--c:${esc(lg.color)}">${esc(lg.short)}</span><span class="nm">${esc(lg.name)}</span>${n ? countOf(n) : ''}</button>`;
  const leagues = orderedLeagues();
  const today = leagues.filter((lg) => dayMs.some((m) => m.l === lg.id));
  const later = leagues.filter((lg) => !today.includes(lg) && matches.some((m) => m.l === lg.id));
  const teams = new Map(allTeams().map((t) => [t.n.toLowerCase(), t]));
  const mine = [...(FAV?.values() || [])];
  return `<section class="fb-card"><h3 class="fb-side-h">${esc(dayLabel(sel))} · ${new Date(`${sel}T12:00:00`).getDate()}. ${MON[new Date(`${sel}T12:00:00`).getMonth()]}</h3>
      <button type="button" class="fb-nav-i" data-act="fb-dash-pick" data-id=""${focusLg || mineOnly ? '' : ' aria-current="true"'}><span class="fb-lg" style="--c:var(--pitch)">≡</span><span class="nm">Alle Ligen</span>${countOf(dayMs.length)}</button>
      ${today.map((lg) => lgBtn(lg, dayMs.filter((m) => m.l === lg.id).length)).join('')}
      <h3 class="fb-side-h">Meine Teams<button type="button" class="fb-side-more" data-act="fb-fav" aria-haspopup="dialog">Ändern</button></h3>
      ${mine.map((n) => { const t = teams.get(n.toLowerCase());
        return `<button type="button" class="fb-nav-i" data-act="fb-dash-team" data-team="${esc(n)}"${teamGame(n) ? '' : ' disabled'}>${logo(t?.logo)}<span class="nm">${esc(n)}</span></button>`; }).join('') || '<p class="fb-side-note">Noch keine Teams gewählt.</p>'}
      ${later.length ? `<h3 class="fb-side-h">Weitere</h3>${later.map((lg) => lgBtn(lg, 0)).join('')}` : ''}</section>`;
}
function sideRightHtml(lg) {
  const lives = livesNow();
  const tick = lives.length ? tickerHtml(lives) : '';
  if (!lg) return tick;
  const tabs = orderedLeagues().filter((l) => TABLE_LEAGUES.has(l.id));
  const t = leagueCache.get(`${lg.id}|table`), s = leagueCache.get(`${lg.id}|scorers`);
  let table = '<p class="fb-x-note">Lade …</p>';
  if (t && !t.available) table = '<p class="fb-x-note">Gerade nicht verfügbar.</p>';
  else if (t) {
    const zone = (rank) => (t.zones || []).find(([a, b]) => rank >= a && rank <= b)?.[2] || '';
    const lt = liveTable(lg.id, t);
    const rows = (lt || t.rows).filter((r) => r.rank <= 12 || isFavName(r.team) || r.live);
    table = `${lt ? liveHead(lt) : ''}<table class="fb-tab"><thead><tr><th>#</th><th class="tm">Team</th><th><abbr title="Spiele">Sp</abbr></th><th><abbr title="Tordifferenz">+/-</abbr></th><th><abbr title="Punkte">Pkt</abbr></th></tr></thead>
      <tbody>${rows.map((r) => `<tr class="${zone(r.rank) ? `z-${zone(r.rank)}` : ''}${isFavName(r.team) ? ' fav' : ''}${r.live ? ` is-live${r.old > r.rank ? ' gained' : ''}` : ''}"><td class="pos">${lt ? livePos(r) : esc(r.rank)}</td><td class="tm"><span class="fb-tmw">${logo(r.logo).replace(' loading="lazy"', '')}${teamCell(lg.id, r.team)}${lt ? liveChip(r) : ''}</span></td>
        <td>${esc(r.p)}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${esc(r.gf - r.ga)}</td><td class="pts">${esc(r.pts)}</td></tr>`).join('')}</tbody></table>`;
  }
  const scorers = s?.available && s.rows?.length ? `<section class="fb-card"><h3 class="fb-card-h"><b>Torschützen</b><small>${esc(lg.name)}</small></h3>
    <div class="fb-sc-list">${s.rows.slice(0, 8).map((r) => `<div class="fb-scr compact${isFavName(r.team) ? ' fav' : ''}"><span class="pos">${esc(r.rank)}</span><span class="who"><b>${esc(r.n)}</b>${r.team ? `<small>${esc(r.team)}</small>` : ''}</span><span class="g">${esc(r.g)}</span></div>`).join('')}</div></section>` : '';
  return `${tick}<section class="fb-card"><h3 class="fb-card-h"><span class="fb-lg" style="--c:${esc(lg.color)}">${esc(lg.short)}</span><b>${esc(lg.name)}</b>
      <button type="button" class="fb-side-more" data-act="fb-table" data-id="${esc(lg.id)}" aria-haspopup="dialog">Ganze Tabelle ›</button></h3>
    ${lgChips(lg.id, 'fb-dash-lg')}${table}</section>${scorers}`;
}
function renderDash(dayMs, matches) {
  const left = $('#fbSideL'), right = $('#fbSideR');
  if (!DASH.matches) { left.innerHTML = ''; right.innerHTML = ''; return; } // Handy: nichts anzeigen und nichts laden
  const tabs = orderedLeagues().filter((l) => TABLE_LEAGUES.has(l.id));
  const id = tableLg || (TABLE_LEAGUES.has(focusLg) ? focusLg : '') || tabs.find((l) => dayMs.some((m) => m.l === l.id))?.id || tabs[0]?.id;
  const lg = tabs.find((l) => l.id === id);
  const keepL = left.scrollTop, keepR = right.scrollTop;
  left.innerHTML = sideLeftHtml(dayMs, matches);
  right.innerHTML = sideRightHtml(lg);
  left.scrollTop = keepL; right.scrollTop = keepR; centerChip(right);
  if (lg) Promise.all([fetchLeague(lg.id, 'table'), fetchLeague(lg.id, 'scorers')]).then((r) => { if (r.some(Boolean)) render(); });
}
// Liga links gewählt: Spielliste filtern, rechts die Tabelle zeigen; ohne Spiele am gewählten Tag zum nächsten Spieltag der Liga
function pickLeague(id) {
  focusLg = focusLg === id ? '' : id; mineOnly = false; markView();
  if (TABLE_LEAGUES.has(focusLg)) tableLg = focusLg;
  if (focusLg) {
    const days = [...new Set(data.matches.filter((m) => m.l === focusLg).map((m) => zDate(new Date(m.utc))))].sort();
    if (!days.includes(sel)) { const today = zDate(new Date()); sel = days.find((k) => k >= today) || days.at(-1) || sel; delete $('#fbDays').dataset.scrolled; }
  }
  open.clear(); render(); scrollTo(0, 0);
}
// Team links gewählt: laufendes Spiel, sonst das nächste, sonst das letzte
function teamGame(n) {
  const k = n.toLowerCase(), now = Date.now();
  const all = data.matches.filter((m) => [m.h, m.a].some((x) => x?.toLowerCase() === k)).sort((a, b) => a.utc.localeCompare(b.utc));
  return all.find(isLive) || all.find((m) => m.st === 'pre' && Date.parse(m.utc) >= now) || all.at(-1);
}
// Zu einem Spiel springen und aufklappen (Live-Tafel, Ticker, Team im Dashboard)
// Ein Spiel auf der Seite: Block oben oder Zeile in der Liste
const gameEl = (id) => document.querySelector(`:is(.fb-hero, .fb-tile, .fb-match)[data-id="${CSS.escape(id)}"]`);
function openMatch(m) {
  lgPeek.add(m.l);
  mineOnly = false; focusLg = ''; sel = zDate(new Date(m.utc)); open.add(m.id);
  markView();
  delete $('#fbDays').dataset.scrolled;
  render();
  if (hasPage(m)) { openReport(m); return; }
  if (m.st !== 'pre' && !m.goals) loadGoals(m);
  gameEl(m.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- Live-Tabelle: laufende Spiele (und heute schon beendete, die die Tabelle noch nicht enthält) einrechnen ----------
const teamKey = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, '').replace(/\b(a?fc|cf|sc)\b/g, '').replace(/[^a-z]/g, '');
function rowOf(rows, n) {
  const k = teamKey(n);
  return rows.find((r) => teamKey(r.team) === k) || (k.length >= 5 ? rows.find((r) => { const t = teamKey(r.team); return t.startsWith(k.slice(0, 6)) || k.startsWith(t.slice(0, 6)); }) : null);
}
function liveTable(id, d) {
  if (!d?.rows?.length || !data) return null;
  const ms = data.matches.filter((m) => m.l === id && m.hs != null && m.as != null);
  // Beendete Spiele, die die Tabelle noch nicht enthält, gleich selbst einrechnen: Tabelle älter als das Spielende (asOf), oder der
  // Server hat beim Nachladen festgestellt, dass die Quelle das Resultat noch nicht eingetragen hat (missing)
  const asOf = Date.parse(d.asOf || '') || 0, today = zDate(new Date()), missing = new Set(d.missing || []);
  const recent = (m) => (asOf ? Date.now() - Date.parse(m.utc) < 2 * 864e5 && asOf < Date.parse(m.utc) + 115 * 60 * 1000 : ms.some(isLive) && zDate(new Date(m.utc)) === today); // ohne Zeitstempel (alter Server) nur während Live-Spielen
  const use = ms.filter((m) => isLive(m) || (m.st === 'ft' && (missing.has(m.id) || recent(m))));
  if (!use.length) return null;
  const rows = d.rows.map((r) => ({ ...r, old: r.rank, live: null }));
  let n = 0;
  for (const m of use) {
    const H = rowOf(rows, m.h), A = rowOf(rows, m.a);
    if (!H || !A || H === A) continue;
    n++;
    for (const [T, f, a] of [[H, m.hs, m.as], [A, m.as, m.hs]]) {
      T.p += 1; T.gf += f; T.ga += a; T.pts += f > a ? 3 : f === a ? 1 : 0;
      if (isLive(m)) T.live = { s: `${f}:${a}`, res: f > a ? 'w' : f < a ? 'l' : 'd', t: m.st === 'ht' ? 'HZ' : m.min ? `${esc(m.min)}'` : '' };
    }
  }
  if (!n) return null;
  rows.sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || x.old - y.old);
  rows.forEach((r, i) => { r.rank = i + 1; });
  rows.live = use.some(isLive);
  return rows;
}
const livePos = (r) => { const d = r.old - r.rank; return `${esc(r.rank)}${r.live && d ? `<span class="fb-mv ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</span>` : ''}`; };
const liveChip = (r) => (r.live ? `<span class="fb-lsc ${esc(r.live.res)}">${esc(r.live.s)}${r.live.t ? ` ${esc(r.live.t)}` : ''}</span>` : '');
// Premier League: Team antippen öffnet die Teamseite
const teamCell = (id, n) => (id === 'pl' ? `<button type="button" class="nm" data-act="fb-team" data-team="${esc(n)}">${esc(n)}</button>` : `<span class="nm">${esc(n)}</span>`);
const liveHead = (lt) => (lt.live ? '<p class="fb-livehead"><b>Live-Tabelle</b>Laufende Spiele eingerechnet · farbig = spielt gerade, grün = Plätze gewonnen</p>'
  : '<p class="fb-livehead done"><b>Aktuell</b>Neueste Resultate schon eingerechnet</p>');

// ---------- Blatt: Tabelle / Torschützen ----------
// ---------- Seite «Premier League» (liga.js): Spieltag, Tabelle, Chancen, Verlauf, Elf der Woche, Torschützen, Ausfälle, Teams ----------
let coursePick = null, xiDay = 0, lgDay = 0, lgKind = 'g'; // gewählte Teams im Verlauf, Spieltage (0 = der aktuelle), Tore oder Vorlagen
function courseBody(d) {
  if (!coursePick) { // zuerst das eigene Team und das bestplatzierte andere
    const mine = d.teams.find((t) => [...(FAV?.values() || [])].some((n) => clubName(n).startsWith(clubName(t.n)))) || d.teams[0];
    coursePick = [mine.code, d.teams.find((t) => t !== mine).code];
  }
  return courseHtml(d, coursePick);
}
function elevenBody() {
  const last = plCache.get('xi:0')?.d, d = plCache.get(`xi:${xiDay}`)?.d;
  if (!xiDay) return !last ? '<p class="fb-x-note">Lade …</p>' : last.available ? elevenHtml(last) : '<p class="fb-x-note">Gerade nicht verfügbar.</p>';
  return elevenHtml(d?.available ? d : { ev: xiDay, last: last?.last || xiDay, wait: !d });
}
const plGames = () => (data?.matches || []).filter((m) => m.l === 'pl').sort((a, b) => a.utc.localeCompare(b.utc) || a.h.localeCompare(b.h));
// Spieltag aus den Paarungen der Funktion (Big Balls nennt ihn erst nach dem Spiel). Gezeigt werden nur Spieltage, deren Spiele alle in der
// Übersicht stehen. Vorgabe: der Spieltag des ersten Spiels, das heute stattfindet oder noch kommt
function matchday() {
  const all = plGames(), fx = plCache.get('liga')?.d?.fx || [], today = zDate(new Date());
  const open = (m) => m.st !== 'off' && (m.st !== 'ft' ? Date.parse(m.utc) > Date.now() - 4 * 3600e3 : zDate(new Date(m.utc)) === today);
  const same = (n, k) => clubName(n).startsWith(clubName(k)), evOf = new Map(all.map((m) => [m, fx.find((f) => same(m.h, f[1]) && same(m.a, f[2]))?.[0] || 0]));
  const evs = [...new Set(evOf.values())].filter((ev) => ev && all.filter((m) => evOf.get(m) === ev).length === fx.filter((f) => f[0] === ev).length).sort((a, b) => a - b);
  if (!evs.length) return { ev: 0, list: all.filter(open).slice(0, 10) };
  const cur = evOf.get(all.find(isLive) || all.find(open)), ev = evs.includes(lgDay) ? lgDay : evs.includes(cur) ? cur : evs.at(-1), i = evs.indexOf(ev);
  return { ev, list: all.filter((m) => evOf.get(m) === ev), prev: evs[i - 1] || 0, next: evs[i + 1] || 0 };
}
const plWhen = (m) => `${dayLabel(zDate(new Date(m.utc)))} ${zTime(new Date(m.utc))}`;
function leagueBody() {
  const season = plCache.get('season')?.d, day = matchday(), next = plGames().find((m) => isLive(m)) || plGames().find((m) => m.st === 'pre' && Date.parse(m.utc) > Date.now());
  return leagueHtml({ day, season, kind: lgKind, table: tableBody('pl', 'table'), chance: () => chanceHtml(season), course: () => courseBody(season), eleven: elevenBody(),
    sub: !next ? `Saison ${seasonName()}` : entryText({ m: next, when: plWhen(next), live: isLive(next) }),
    d: plCache.get('liga')?.d, scorers: leagueCache.get('pl|scorers'),
    h: { logo, time: (m) => zTime(new Date(m.utc)), day: (m) => { const k = zDate(new Date(m.utc)), d = new Date(`${k}T12:00:00`), l = dayLabel(k); return /^(Heute|Morgen|Gestern)$/.test(l) ? l : `${l}, ${d.getDate()}. ${MON[d.getMonth()]}`; } } });
}
const seasonName = () => { const d = new Date(), y = d.getFullYear() - (d.getMonth() < 6 ? 1 : 0); return `${y}/${String(y + 1).slice(2)}`; };
// Zum Abschnitt springen; beim Öffnen so lange nachführen, bis alles geladen ist (page.to) oder jemand selbst scrollt
function jumpTo(to, smooth) {
  const el = $('#fbRep'), sec = el?.querySelector(`[data-sec="${CSS.escape(to)}"]`), bar = el?.querySelector('.lg-jump');
  if (!sec) return;
  const top = el.scrollTop + sec.getBoundingClientRect().top - el.getBoundingClientRect().top - bar.offsetHeight - (parseFloat(getComputedStyle(bar).top) || 0) - 4;
  el.scrollTo({ top, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
}
function stopJump() {
  if (!page?.to) return;
  const { to, ...rest } = page; page = rest;
  history.replaceState({ ...history.state, page }, '');
}
async function loadLiga() {
  const show = () => { if (page?.t !== 'lg') return; renderPage(); if (page.to) jumpTo(page.to); };
  const el = $('#fbRep');
  if (page.to) for (const t of ['touchstart', 'wheel', 'keydown']) el.addEventListener(t, stopJump, { once: true, passive: true });
  if (page.to) jumpTo(page.to);
  const more = async () => { const d = await loadPl('liga', 'fbliga=pl'); if (!d?.available) await fetchLeague('pl', 'scorers'); };
  await Promise.all([fetchLeague('pl', 'table'), loadPl('season', 'fbseason=pl'), loadPl(`xi:${xiDay}`, `fbxi=${xiDay}`), more()].map((p) => p.then(show)));
  if (page?.t === 'lg') stopJump();
}
const openLiga = (to = '') => openPage({ t: 'lg', id: 'pl', ...(to ? { to } : {}) });
// Karte über den Spielen: wo dein Team steht und wann es spielt
// Kopf der Premier League; text = Angaben zum Tag (leer: wo dein Team steht und wann es spielt), rows = die Spiele darunter
function ligaEntry(text = '', rows = '') {
  const all = plGames(); if (!all.length) return '';
  if (text) return entryHtml(text, rows);
  const names = [...(FAV?.values() || [])], team = names.find((n) => all.some((m) => [m.h, m.a].some((x) => x.toLowerCase() === n.toLowerCase())));
  const mine = team ? all.filter((m) => [m.h, m.a].some((x) => x.toLowerCase() === team.toLowerCase())) : all;
  const m = mine.find(isLive) || mine.find((x) => x.st === 'pre' && Date.parse(x.utc) > Date.now());
  const t = team && leagueCache.get('pl|table');
  if (team && !t) fetchLeague('pl', 'table').then((ok) => { if (ok) render(); });
  const rank = t?.available ? (liveTable('pl', t) || t.rows).find((r) => r.team.toLowerCase() === team.toLowerCase())?.rank || 0 : 0;
  return entryHtml(entryText({ team, rank, m, when: m ? plWhen(m) : '', live: !!m && isLive(m) }), rows);
}
function sheetBody(id, tab) {
  return tableBody(id, tab) + (id === 'pl' ? '<button type="button" class="lg-more" data-act="lg-open">Alles zur Premier League</button>' : '');
}
function tableBody(id, tab) {
  const d = leagueCache.get(`${id}|${tab}`);
  if (!d) return '<p class="fb-x-note">Lade …</p>';
  if (!d.available) return '<p class="fb-x-note">Gerade nicht verfügbar.</p>';
  if (tab === 'scorers') {
    const openLiga = d.source === 'OpenLigaDB';
    return `<div class="fb-sc-head${openLiga ? ' compact' : ''}"><span></span><span>Spieler</span><span>Tore</span>${openLiga ? '' : '<span>Vorl.</span>'}</div><div class="fb-sc-list">${d.rows.map((r) => `<div class="fb-scr${openLiga ? ' compact' : ''}${isFavName(r.team) ? ' fav' : ''}"><span class="pos">${esc(r.rank)}</span>
      <span class="who"><b>${esc(r.n)}</b>${r.team ? `<small>${esc(r.team)}</small>` : ''}</span><span class="g">${esc(r.g)}</span>${openLiga ? '' : `<span class="a">${esc(r.a)}</span>`}</div>`).join('')}</div><p class="fb-x-src">Quelle: ${esc(d.source || 'Big Balls')}</p>`;
  }
  const zone = (rank) => (d.zones || []).find(([a, b]) => rank >= a && rank <= b)?.[2] || '';
  const lt = liveTable(id, d);
  return `${lt ? liveHead(lt) : ''}<table class="fb-tab"><thead><tr><th>#</th><th class="tm">Team</th><th><abbr title="Spiele">Sp</abbr></th><th><abbr title="Tore">Tore</abbr></th><th><abbr title="Tordifferenz">+/-</abbr></th><th><abbr title="Punkte">Pkt</abbr></th></tr></thead>
    <tbody>${(lt || d.rows).map((r) => `<tr class="${zone(r.rank) ? `z-${zone(r.rank)}` : ''}${isFavName(r.team) ? ' fav' : ''}${r.live ? ` is-live${r.old > r.rank ? ' gained' : ''}` : ''}"><td class="pos">${lt ? livePos(r) : esc(r.rank)}</td><td class="tm"><span class="fb-tmw">${logo(r.logo).replace(' loading="lazy"', '')}${teamCell(id, r.team)}${lt ? liveChip(r) : ''}</span></td>
      <td>${esc(r.p)}</td><td>${esc(r.gf)}:${esc(r.ga)}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${esc(r.gf - r.ga)}</td><td class="pts">${esc(r.pts)}</td></tr>`).join('')}</tbody></table>
    <p class="fb-zones">${(d.zones || []).map((z) => `<span class="z-${z[2]}">${ZONE_NAME[z[2]] || ''}</span>`).join('')}</p><p class="fb-x-src">Quelle: ${esc(d.source || 'Big Balls')}</p>`;
}
// ---------- Blatt: Teams wählen ----------
const NATION_LEAGUES = new Set(['unl', 'wcq', 'emq', 'wc', 'em', 'fr']);
const FAV_ORDER = ['chsl', 'chcl', 'pl', 'efl', 'bl1', 'bl2', 'laliga', 'seriea', 'ligue1', 'ucl'];
// Alle Teams aus dem Spielplan: je Name einmal, mit Wappen und der Liga, unter der es in der Auswahl erscheint
function allTeams() {
  const seen = new Map();
  const rank = (l) => (NATION_LEAGUES.has(l) ? 99 : FAV_ORDER.indexOf(l) < 0 ? 50 : FAV_ORDER.indexOf(l));
  for (const m of data?.matches || []) {
    for (const [n, lg] of [[m.h, m.hl], [m.a, m.al]]) {
      if (!n) continue;
      const k = n.toLowerCase(), cur = seen.get(k);
      if (!cur || rank(m.l) < rank(cur.l)) seen.set(k, { n, logo: lg || cur?.logo || '', l: m.l });
      else if (!cur.logo && lg) cur.logo = lg;
    }
  }
  return [...seen.values()];
}
function favSheetHtml() {
  const teams = allTeams(), groups = [];
  const name = (id) => data?.leagues.find((l) => l.id === id);
  for (const id of [...FAV_ORDER, ...(data?.leagues || []).map((l) => l.id).filter((id) => !FAV_ORDER.includes(id) && !NATION_LEAGUES.has(id))]) {
    const list = teams.filter((t) => t.l === id);
    if (list.length) groups.push({ lg: name(id), title: id === 'ucl' ? 'Weitere Teams (Champions League)' : name(id)?.name, list });
  }
  const nat = teams.filter((t) => NATION_LEAGUES.has(t.l));
  if (nat.length) groups.push({ lg: { short: 'NAT', color: '#64748B' }, title: 'Nationalteams', list: nat });
  const btn = (t) => `<button type="button" class="fb-pick" data-act="fb-fav-toggle" data-team="${esc(t.n)}" aria-pressed="${isFavName(t.n)}">${logo(t.logo)}<span>${esc(t.n)}</span><i aria-hidden="true">★</i></button>`;
  return `<div class="fb-sheet-dim" data-act="fb-sheet-close"></div>
    <section class="fb-sheet" role="dialog" aria-modal="true" aria-labelledby="fbSheetTitle"><span class="fb-grab" aria-hidden="true"></span>
      <div class="fb-sheet-h"><span class="fb-lg" style="--c:var(--gold)">★</span><b id="fbSheetTitle">${sheet?.required ? 'Deine Teams' : 'Meine Teams'}</b><small class="fb-fav-n" aria-live="polite"></small>
        ${sheet?.required ? '<button type="button" class="fb-fav-done" data-act="fb-sheet-close">Fertig</button>' : '<button type="button" class="fb-sheet-x" data-act="fb-sheet-close" aria-label="Fertig">✕</button>'}</div>
      ${sheet?.required ? '<p class="fb-fav-intro">Wähle mindestens ein Team. Seine Spiele erscheinen zuoberst unter «Meine Spiele» und in der Ansicht «Meine». Ändern kannst du die Auswahl jederzeit unter «Ich».</p>' : ''}
      <div class="fb-fav-search"><input type="search" id="fbFavQ" placeholder="Team suchen" aria-label="Team suchen" autocomplete="off"></div>
      <div class="fb-sheet-body">${groups.map((g) => `<section class="fb-pick-g"><h3><span class="fb-lg" style="--c:${esc(g.lg?.color || '#555')}">${esc(g.lg?.short || '')}</span>${esc(g.title || '')}</h3>
        <div class="fb-pick-list">${g.list.sort((a, b) => a.n.localeCompare(b.n, 'de')).map(btn).join('')}</div></section>`).join('') || '<p class="fb-x-note">Lade …</p>'}
        <p class="fb-x-note fb-pick-none" hidden>Kein Team gefunden.</p></div></section>`;
}
function favCount() {
  const n = FAV?.size || 0, el = document.querySelector('.fb-fav-n'), done = document.querySelector('.fb-fav-done');
  if (el) el.textContent = n ? `${n} gewählt` : '';
  if (done) done.disabled = !n;
}
function filterFav(q) {
  const k = q.trim().toLowerCase();
  let any = false;
  document.querySelectorAll('.fb-pick-g').forEach((g) => {
    let vis = 0;
    g.querySelectorAll('.fb-pick').forEach((b) => { const on = !k || b.dataset.team.toLowerCase().includes(k); b.hidden = !on; if (on) vis++; });
    g.hidden = !vis; if (vis) any = true;
  });
  const none = document.querySelector('.fb-pick-none'); if (none) none.hidden = any;
}
function toggleFav(n) {
  if (!FAV) FAV = new Map();
  const k = n.toLowerCase();
  if (FAV.has(k) && FAV.size <= 1) { toast('Mindestens ein Team bleibt gewählt.'); return; }
  if (FAV.has(k)) FAV.delete(k); else FAV.set(k, n);
  saveFav(); pushFav();
  document.querySelectorAll('.fb-pick').forEach((b) => { if (b.dataset.team.toLowerCase() === k) b.setAttribute('aria-pressed', String(FAV.has(k))); });
  favCount();
}

function renderSheet() {
  let el = $('#fbSheet');
  if (!sheet) { if (el) { el.remove(); document.body.classList.remove('fb-sheet-open'); } return; }
  if (sheet.id === 'player') {
    if (!el) { el = document.createElement('div'); el.id = 'fbSheet'; el.className = 'fb-sheet-wrap'; document.body.appendChild(el); document.body.classList.add('fb-sheet-open'); }
    el.innerHTML = `<div class="fb-sheet-dim" data-act="fb-sheet-close"></div>
      <section class="fb-sheet" role="dialog" aria-modal="true" aria-labelledby="fbSheetTitle"><span class="fb-grab" aria-hidden="true"></span>
        <div class="fb-sheet-h fb-ps-bar"><button type="button" class="fb-sheet-x" data-act="fb-sheet-close" aria-label="Schliessen">✕</button></div>
        <div class="fb-sheet-body">${playerHtml(playerCache.get(sheet.pid))}</div></section>`;
    return;
  }
  if (sheet.id === 'usage') {
    if (!el) { el = document.createElement('div'); el.id = 'fbSheet'; el.className = 'fb-sheet-wrap'; document.body.appendChild(el); document.body.classList.add('fb-sheet-open'); }
    const keepScroll = el.querySelector('.fb-sheet-body')?.scrollTop || 0;
    el.innerHTML = usageSheetHtml();
    el.querySelector('.fb-sheet-body').scrollTop = keepScroll;
    return;
  }
  if (sheet.id === 'order') {
    if (!el) { el = document.createElement('div'); el.id = 'fbSheet'; el.className = 'fb-sheet-wrap'; document.body.appendChild(el); document.body.classList.add('fb-sheet-open'); }
    const keepScroll = el.querySelector('.fb-sheet-body')?.scrollTop || 0;
    el.innerHTML = orderSheetHtml();
    el.querySelector('.fb-sheet-body').scrollTop = keepScroll;
    return;
  }
  if (sheet.id === 'fav') {
    if (!el) { el = document.createElement('div'); el.id = 'fbSheet'; el.className = 'fb-sheet-wrap'; document.body.appendChild(el); document.body.classList.add('fb-sheet-open'); }
    el.innerHTML = favSheetHtml(); favCount();
    el.querySelector('#fbFavQ').addEventListener('input', (e) => filterFav(e.target.value));
    return;
  }
  const lg = data?.leagues.find((l) => l.id === sheet.id);
  if (!el) {
    el = document.createElement('div'); el.id = 'fbSheet'; el.className = 'fb-sheet-wrap';
    document.body.appendChild(el); document.body.classList.add('fb-sheet-open');
  }
  const keep = el.querySelector('.fb-sheet-body')?.scrollTop || 0;
  // Championship: nur Tabelle (Sportradar liefert hier keine Torschützenliste)
  const tabs = sheet.id === 'efl' ? [] : [['table', 'Tabelle'], ['scorers', 'Torschützen']];
  el.innerHTML = `<div class="fb-sheet-dim" data-act="fb-sheet-close"></div>
    <section class="fb-sheet" role="dialog" aria-modal="true" aria-labelledby="fbSheetTitle"><span class="fb-grab" aria-hidden="true"></span>
      <div class="fb-sheet-h"><span class="fb-lg" style="--c:${esc(lg?.color || '#555')}">${esc(lg?.short || '')}</span><b id="fbSheetTitle">${esc(lg?.name || '')}</b>
        <button type="button" class="fb-sheet-x" data-act="fb-sheet-close" aria-label="Schliessen">✕</button></div>
      ${lgChips(sheet.id, 'fb-sheet-lg')}
      ${tabs.length ? `<div class="fb-seg" role="tablist">${tabs.map(([k, t]) => `<button type="button" role="tab" data-act="fb-sheet-tab" data-tab="${k}" aria-selected="${sheet.tab === k}">${t}</button>`).join('')}</div>` : ''}
      <div class="fb-sheet-body">${sheetBody(sheet.id, sheet.tab)}</div></section>`;
  el.querySelector('.fb-sheet-body').scrollTop = keep;
  centerChip(el);
}
async function openSheet(id, tab) {
  sheet = { id, tab: id === 'efl' ? 'table' : tab }; renderSheet();
  document.querySelector('.fb-sheet-x')?.focus();
  if (await fetchLeague(id, tab) && sheet && sheet.id === id && sheet.tab === tab) renderSheet();
}
// ---------- Blatt: Reihenfolge der Ligen (lokal gespeichert) ----------
let leagueOrder = (() => { try { const v = JSON.parse(store.get('el-fb-order', 'null')); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } })();
function orderedLeagues() {
  const list = data?.leagues || [], pos = (lg, i) => { const k = leagueOrder.indexOf(lg.id); return k < 0 ? 1000 + i : k; };
  return list.map((lg, i) => ({ lg, p: pos(lg, i) })).sort((a, b) => a.p - b.p).map((x) => x.lg);
}
// ---------- Blatt: API-Verbrauch pro Liga und Datenelement (Zähler der Funktion, ?usage=1) ----------
let usage = null, usageDay = 0;
async function loadUsage() {
  try {
    const res = await fetch(`${DATA_URL}?usage=1`, { headers: { apikey: SUPABASE_ANON_KEY }, cache: 'no-store', signal: AbortSignal.timeout(20000) });
    const d = await res.json();
    usage = Array.isArray(d?.days) ? d : { error: 'Der Zähler läuft erst nach dem Neu-Einspielen der Funktion «fussball».' };
  } catch { usage = { error: 'Verbrauch gerade nicht erreichbar.' }; }
  if (sheet?.id === 'usage') renderSheet();
}
const SRC_NAME = { bb: 'Big Balls', sr: 'Sportradar', goal: 'GOAL', fpl: 'FPL', fd: 'football-data.co.uk', oldb: 'OpenLigaDB' };
function usageSheetHtml() {
  const head = `<div class="fb-sheet-dim" data-act="fb-sheet-close"></div>
    <section class="fb-sheet" role="dialog" aria-modal="true" aria-labelledby="fbSheetTitle"><span class="fb-grab" aria-hidden="true"></span>
      <div class="fb-sheet-h"><span class="fb-lg" style="--c:var(--pitch)">≋</span><b id="fbSheetTitle">API-Verbrauch</b>
        <button type="button" class="fb-sheet-x" data-act="fb-sheet-close" aria-label="Schliessen">✕</button></div>`;
  if (!usage) return `${head}<div class="fb-sheet-body"><p class="fb-x-note">Lade …</p></div></section>`;
  if (usage.error) return `${head}<div class="fb-sheet-body"><p class="fb-x-note">${esc(usage.error)}</p></div></section>`;
  const day = usage.days[usageDay] || usage.days[0];
  const lgs = new Map(usage.leagues.map((l) => [l.id, l]));
  const label = (d, i) => (i === 0 ? 'Heute' : i === 1 ? 'Gestern' : new Intl.DateTimeFormat('de-CH', { weekday: 'short', day: 'numeric', month: 'numeric' }).format(new Date(`${d}T12:00:00Z`)));
  const tot = (src) => day.rows.filter((r) => r.src === src).reduce((a, r) => a + r.n, 0);
  const meter = (src, counted) => {
    const n = day[src] ?? counted, max = usage.max[src] || 0, pct = max ? Math.min(100, Math.round((n / max) * 100)) : 0;
    return `<div class="fb-use-m"><span><b>${SRC_NAME[src]}</b> ${esc(n)} von ${esc(max)}</span><i style="--w:${pct}%"></i></div>`;
  };
  // Nach Liga gruppieren: zuerst «alle Ligen» (Live-Feed, Tagesliste), dann die Ligen nach Verbrauch
  const groups = new Map();
  for (const r of day.rows) { const k = r.lg || '?'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const sum = (list) => list.reduce((a, r) => a + r.n, 0);
  const order = [...groups.keys()].sort((a, b) => (a === 'alle' ? -1 : b === 'alle' ? 1 : a === '?' ? 1 : b === '?' ? -1 : sum(groups.get(b)) - sum(groups.get(a))));
  const top = Math.max(1, ...day.rows.map((r) => r.n));
  const card = (k) => {
    const lg = lgs.get(k), list = groups.get(k).sort((a, b) => b.n - a.n);
    const name = k === 'alle' ? 'Alle Ligen zusammen' : k === '?' ? 'Ohne Zuordnung' : lg?.name || k;
    const badge = k === 'alle' ? '<span class="fb-lg" style="--c:var(--pitch)">≡</span>' : lg ? `<span class="fb-lg" style="--c:${esc(lg.color)}">${esc(lg.short)}</span>` : '<span class="fb-lg" style="--c:#6B7280">?</span>';
    return `<section class="fb-use-card"><h3>${badge}<b>${esc(name)}</b><small>${sum(list)}</small></h3>
      ${list.map((r) => `<div class="fb-use-r"><span class="el">${esc(r.el)}</span><span class="src ${esc(r.src)}">${SRC_NAME[r.src] || esc(r.src)}</span><span class="n">${esc(r.n)}</span><i style="--w:${Math.max(2, Math.round((r.n / top) * 100))}%"></i></div>`).join('')}</section>`;
  };
  return `${head}
      <div class="fb-seg fb-use-days" role="tablist">${usage.days.map((d, i) => `<button type="button" role="tab" data-act="fb-use-day" data-i="${i}" aria-selected="${i === usageDay}">${esc(label(d.day, i))}</button>`).join('')}</div>
      <div class="fb-sheet-body">
        <div class="fb-use-top">${meter('bb', tot('bb'))}${meter('sr', tot('sr'))}${usage.max.goal ? meter('goal', tot('goal')) : ''}</div>
        <p class="fb-use-free"><b>Gratis, ohne feste Grenze:</b> FPL ${esc(tot('fpl'))} · OpenLigaDB ${esc(tot('oldb'))}</p>
        ${day.rows.length ? order.map(card).join('') : '<p class="fb-x-note">Für diesen Tag noch keine gezählten Abfragen.</p>'}
        <p class="fb-x-src">Gezählt pro Abfrage an Big Balls, Sportradar, GOAL (Schweizer Ligen), FPL (Premier League live) und OpenLigaDB (Bundesliga). Tag nach UTC, also ab 01:00 Schweizer Zeit. Wikipedia und Wikidata sind frei und nicht gezählt.</p>
      </div></section>`;
}
function orderSheetHtml() {
  const list = orderedLeagues();
  return `<div class="fb-sheet-dim" data-act="fb-sheet-close"></div>
    <section class="fb-sheet" role="dialog" aria-modal="true" aria-labelledby="fbSheetTitle"><span class="fb-grab" aria-hidden="true"></span>
      <div class="fb-sheet-h"><span class="fb-lg" style="--c:var(--blue)">≡</span><b id="fbSheetTitle">Reihenfolge der Ligen</b>
        <button type="button" class="fb-order-reset" data-act="fb-order-reset"${leagueOrder.length ? '' : ' disabled'}>Standard</button>
        <button type="button" class="fb-sheet-x" data-act="fb-sheet-close" aria-label="Fertig">✕</button></div>
      <p class="fb-fav-intro">So erscheinen die Ligen in der Spielübersicht («Meine Spiele» bleibt immer zuoberst).</p>
      <div class="fb-sheet-body"><ol class="fb-order">${list.map((lg, i) => `<li><span class="fb-lg" style="--c:${esc(lg.color)}">${esc(lg.short)}</span><span class="nm">${esc(lg.name)}</span>
        <button type="button" class="fb-order-b" data-act="fb-order" data-id="${esc(lg.id)}" data-dir="-1" aria-label="${esc(lg.name)} nach oben"${i ? '' : ' disabled'}>↑</button>
        <button type="button" class="fb-order-b" data-act="fb-order" data-id="${esc(lg.id)}" data-dir="1" aria-label="${esc(lg.name)} nach unten"${i < list.length - 1 ? '' : ' disabled'}>↓</button></li>`).join('')}</ol></div></section>`;
}
function moveLeague(id, dir) {
  const ids = orderedLeagues().map((lg) => lg.id), i = ids.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  leagueOrder = ids; store.set('el-fb-order', JSON.stringify(ids));
  renderSheet(); render();
  document.querySelector(`.fb-order-b[data-id="${CSS.escape(id)}"][data-dir="${dir}"]:not(:disabled)`)?.focus();
}

// ---------- Blatt: Spielerprofil (Sportradar + Wikipedia) ----------
const playerCache = new Map();
function ageOf(birth) {
  const b = new Date(`${birth}T12:00:00`); if (Number.isNaN(b.getTime())) return null;
  const n = new Date(); let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}
const dash = (v) => (v == null ? '–' : esc(v));
// Transfers und Karriere (Blatt und Spielerseite)
function careerHtml(d0) {
  const d = { ...d0, career: d0.career || [] };
  const fee = (t) => (t.fee ? `${t.fee >= 1e6 ? `${Math.round(t.fee / 1e5) / 10} Mio.` : `${Math.round(t.fee / 1e3)}'`} €` : /loan|leih/i.test(t.type) ? 'Leihe' : /free|ablösefrei/i.test(t.type) ? 'ablösefrei' : '');
  const transfers = (d.transfers || []).map((t) => `<div class="fb-ps-st"><span class="nm">${esc(t.from)} → ${esc(t.to)}${fee(t) ? ` <small>${esc(fee(t))}</small>` : ''}</span><span class="yrs">${esc(String(t.date).slice(0, 4))}</span></div>`).join('');
  const clubs = d.career.filter((c) => c.kind !== 'youth'), youth = d.career.filter((c) => c.kind === 'youth');
  const yrs = (c) => (c.to == null ? `seit ${c.from}` : c.to > c.from ? `${c.from}–${c.to}` : String(c.from));
  const career = clubs.map((c, i) => `<div class="fb-ps-st${c.to == null && c.kind === 'club' && i === 0 ? ' now' : ''}"><span class="nm">${esc(c.team)}${c.loan ? ' <small>Leihe</small>' : ''}${c.kind === 'nat' ? ' <small>Nationalteam</small>' : ''}</span>
    ${c.gp != null ? `<span class="cg">${esc(c.gp)} Sp.${c.g != null ? ` · ${esc(c.g)} T.` : ''}</span>` : ''}<span class="yrs">${yrs(c)}</span></div>`).join('');
  return `${transfers ? `<div class="fb-ps-sec"><h4>Transfers</h4><div class="fb-ps-career">${transfers}</div></div>` : ''}${career ? `<div class="fb-ps-sec"><h4>Karriere</h4><div class="fb-ps-career">${career}</div>${youth.length ? `<p class="fb-ps-youth">Jugend: ${esc(youth.map((c) => c.team).join(', '))}</p>` : ''}</div>` : ''}`;
}
function playerHtml(d) {
  if (!d) return '<p class="fb-x-note">Lade Profil …</p>';
  if (!d.available) return `<p class="fb-x-note">${esc(d.message || 'Profil gerade nicht verfügbar.')}</p>`;
  d = { ...d, name: String(d.name || ''), seasons: d.seasons || [], games: d.games || [], career: d.career || [] };
  const age = ageOf(d.birth), [y, mo, da] = String(d.birth).split('-');
  const ini = d.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const facts = [['Alter', age != null ? `${age} (${Number(da)}.${Number(mo)}.${y})` : null], ['Nation', d.nation], ['Grösse / Gewicht', d.height ? `${d.height} cm${d.weight ? ` · ${d.weight} kg` : ''}` : null], ['Starker Fuss', d.foot]]
    .filter((f) => f[1]);
  // Saisonwerte: nur die jüngste Saison, pro Wettbewerb eine Zeile
  const year = d.seasons.map((x) => x.year).sort().at(-1);
  const seas = d.seasons.filter((x) => (x.cur || x.year === year) && x.st.gp);
  const tiles = (st, full) => `<div class="fb-ps-tiles"><div><b>${dash(st.gp)}</b><small>Spiele</small></div><div class="hi"><b>${dash(st.g)}</b><small>Tore</small></div><div class="hi"><b>${dash(st.a)}</b><small>Vorlagen</small></div><div><b>${dash(st.min)}</b><small>Minuten</small></div></div>`
    + (full && (st.sh != null || st.y != null) ? `<div class="fb-ps-tiles"><div><b>${dash(st.sh)}</b><small>Schüsse</small></div><div><b>${dash(st.on)}</b><small>aufs Tor</small></div><div><b>${dash(st.y)}</b><small>Gelb</small></div><div><b>${dash(st.r)}</b><small>Rot</small></div></div>` : '');
  const games = d.games.map((g) => {
    const t = new Date(g.utc), opp = g.home === false ? `bei ${g.h}` : g.home ? `gegen ${g.a}` : `${g.h} – ${g.a}`;
    const my = g.home === false ? g.as : g.hs, ot = g.home === false ? g.hs : g.as;
    const res = g.home == null || my == null ? 'd' : my > ot ? 'w' : my < ot ? 'l' : 'd';
    const me = [g.g ? `<b>${esc(g.g)}</b> ${g.g === 1 ? 'Tor' : 'Tore'}` : '', g.ast ? `<b>${esc(g.ast)}</b> Vorl.` : ''].filter(Boolean).join(' · ') || (g.min != null ? `${esc(g.min)}'` : g.in ? 'eingewechselt' : '');
    return `<div class="fb-ps-g"><span class="dt">${t.getDate()}.${t.getMonth() + 1}.</span><span class="vs">${esc(opp)}${g.comp ? `<small>${esc(g.comp)}</small>` : ''}</span><span class="res ${res}">${dash(g.hs)}:${dash(g.as)}</span><span class="me">${me}</span></div>`;
  }).join('');
  return `<div class="fb-ps-head"><span class="fb-ps-av">${d.img ? `<img src="${esc(d.img)}" alt="">` : esc(ini)}${d.no !== '' && d.no != null ? `<span class="no">${esc(d.no)}</span>` : ''}</span>
      <div><h3 id="fbSheetTitle">${esc(d.name)}</h3><p>${esc([d.club, d.pos].filter(Boolean).join(' · '))}</p></div></div>
    ${facts.length ? `<div class="fb-ps-sec"><div class="fb-ps-facts">${facts.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div></div>` : ''}
    ${seas.map((x, i) => `<div class="fb-ps-sec"><h4>Saison ${esc(x.year || x.season)} · ${esc(x.comp)}</h4>${tiles(x.st, i === 0)}</div>`).join('')}
    ${games ? `<div class="fb-ps-sec"><h4>Letzte Spiele</h4><div class="fb-ps-games">${games}</div></div>` : ''}
    ${careerHtml(d)}
    <p class="fb-x-src">Quellen: ${String(d.id).startsWith("bb:") ? "Big Balls" : "Sportradar"}${d.career.length || d.img ? ` · Karriere${d.img ? ' und Foto' : ''}: Wikipedia/Wikimedia` : ''}</p>`;
}
// Torschütze ohne ID (Big Balls): in der Aufstellung des Spiels (Sportradar) über den Namen suchen
const normName = (n) => String(n || '').replace(/\s*\((Pen\.|Eigentor)\)\s*$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
async function openScorer(mid, name) {
  const m = data?.matches.find((x) => x.id === mid);
  if (!m) return;
  const k = `${mid}|lineup`;
  if (!detailCache.get(k)?.available) await loadDetail(m, 'lineup');
  const d = detailCache.get(k);
  const want = normName(name), last = want.split(' ').pop(), first = want[0];
  const all = [];
  for (const t of [d?.home, d?.away]) {
    if (!t) continue;
    for (const p of t.start || []) all.push({ id: p.id, n: p.n });
    (t.bench || []).forEach((n, i) => all.push({ id: t.benchIds?.[i], n }));
  }
  const cand = all.filter((p) => p.id);
  const hit = cand.find((p) => normName(p.n) === want)
    || cand.filter((p) => normName(p.n).split(' ').pop() === last).find((p, _, arr) => arr.length === 1 || normName(p.n)[0] === first);
  if (hit) openPlayer(hit.id); else toast('Zu diesem Torschützen gibt es kein Profil.');
}
async function fetchPlayer(pid) {
  if (playerCache.has(pid)) return playerCache.get(pid);
  let d = null;
  try {
    const res = await fetch(`${DATA_URL}?fbplayer=${encodeURIComponent(pid)}`, { headers: { apikey: SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(45000) });
    d = await res.json();
    if (!res.ok || !d || typeof d !== 'object') d = null;
  } catch { /* Netz oder Zeitüberschreitung */ }
  if (d?.available) playerCache.set(pid, d);
  return d;
}
async function openPlayer(pid) {
  sheet = { id: 'player', pid }; renderSheet();
  document.querySelector('.fb-sheet-x')?.focus();
  if (playerCache.has(pid)) return;
  // Nur gültige Profile merken; sonst Meldung zeigen und beim nächsten Antippen erneut versuchen
  const d = await fetchPlayer(pid);
  if (sheet?.id === 'player' && sheet.pid === pid) {
    if (!d?.available) playerCache.set(pid, { available: false, message: d?.message || 'Profil gerade nicht erreichbar – bitte nochmals antippen.' });
    try { renderSheet(); } catch { /* Darstellung fehlgeschlagen */ }
    if (!d?.available) playerCache.delete(pid);
  }
}

function closeSheet() {
  if (sheet?.id === 'player') { const back = document.querySelector(`[data-act="fb-player"][data-pid="${CSS.escape(sheet.pid)}"]`); sheet = null; renderSheet(); back?.focus(); return; }
  const fav = sheet?.id === 'fav';
  if (sheet?.fromMe && history.length > 1) { history.back(); return; } // «Reihenfolge der Ligen» und «API-Verbrauch» kommen von der Seite «Ich»
  if (fav && sheet.required && !FAV?.size) return; // Pflicht-Auswahl: erst mit mindestens einem Team
  const back = sheet && (fav ? document.querySelector('[data-act="fb-fav"]') || $('#profileBtn') : document.querySelector(`[data-act="fb-table"][data-id="${sheet.id}"]`));
  sheet = null; renderSheet();
  if (fav) render();
  back?.focus();
}
function openFav(required = false) { sheet = { id: 'fav', required }; renderSheet(); if (!required) document.querySelector('.fb-sheet-x')?.focus(); }

async function load() {
  try {
    const res = await fetch(`${DATA_URL}?fb=1`, { headers: { apikey: SUPABASE_ANON_KEY }, cache: 'no-store', signal: AbortSignal.timeout(30000) });
    const d = await res.json();
    if (!res.ok || !Array.isArray(d?.matches)) throw new Error(d?.error || '');
    // Sicherheitsnetz (wie in der Funktion): «live» 180 Min. nach Anpfiff mit Spielstand = beendet; die Quelle meldet das Ende nicht immer
    const stale = Date.now() - 180 * 60 * 1000;
    for (const m of d.matches) if ((m.st === 'live' || m.st === 'ht') && Date.parse(m.utc) < stale && m.hs != null && m.as != null) { m.st = 'ft'; m.min = null; }
    data = d;
    error = '';
    staleNote = res.headers.get('x-offline') ? staleText(res.headers.get('x-offline'), d.updated) : '';
    if (!FAV) { FAV = new Map(allTeams().filter((t) => isFavName(t.n)).map((t) => [t.n.toLowerCase(), t.n])); saveFav(); }
    settleFav();
  } catch (err) {
    if (!data) error = err?.message || 'Die Fussball-Daten sind gerade nicht erreichbar.';
  }
  render(); loadMine();
  window.dispatchEvent(new Event('app-ready'));
  if (sheet?.tab === 'table' && leagueCache.get(`${sheet.id}|table`)?.available) { try { renderSheet(); } catch { /* Darstellung fehlgeschlagen */ } }
  // Offener Spielbericht: bis zum Schluss nachführen
  const rm = repGame();
  if (rm && !hasReport(rm)) loadPreview(rm, page.tab);
  else if (rm && document.visibilityState !== 'hidden') { loadReport(rm); if (!rm.goals) loadGoals(rm); if (!detailCache.get(`${rm.id}|stats`)?.final) loadDetail(rm, 'stats', true); }
  // Aufgeklappte Spiele: Torschützen nachführen, bis die Quelle das Spiel als beendet meldet
  for (const id of open) {
    const m = data?.matches.find((x) => x.id === id);
    if (m && hasPage(m)) continue;
    if (m && m.st !== 'pre' && !m.goals && !goalsCache.get(id)?.final) loadGoals(m);
    if (m && document.visibilityState !== 'hidden' && detailTab.get(id) === 'stats' && m.st !== 'pre' && !detailCache.get(`${id}|stats`)?.final) loadDetail(m, 'stats', true);
  }
  // Spiele ohne mitgelieferte Tore (Big Balls): bei einem neuen Tor eines Lieblingsteams die Torschützen holen, damit
  // «Letzte Tore» und die Live-Tafel sie zeigen (nicht für alle Spiele – das kostet Abfragen)
  for (const m of data?.matches || []) {
    const sum = (m.hs ?? 0) + (m.as ?? 0), before = lastSum.get(m.id);
    lastSum.set(m.id, sum);
    if (isLive(m) && !m.goals && isFav(m) && sum > 0 && before !== sum) loadGoals(m);
  }
  clearTimeout(timer);
  // Nur nachladen, solange die Seite sichtbar ist (Hintergrund-Tab oder gesperrtes Handy: keine Abfragen)
  if (document.visibilityState === 'hidden') return;
  const live = data?.matches.some((m) => m.st === 'live' || m.st === 'ht');
  // Beim Anpfiff neu laden; falls die Quelle den Start noch nicht meldet, die ersten Minuten häufiger prüfen.
  const now = Date.now();
  const matches = data?.matches || [];
  const nextKo = Math.min(...matches.filter((m) => m.st === 'pre' && Date.parse(m.utc) > now).map((m) => Date.parse(m.utc)));
  const justStarted = matches.some((m) => m.st === 'pre' && now >= Date.parse(m.utc) && now - Date.parse(m.utc) <= 5 * 60 * 1000);
  const untilKo = Number.isFinite(nextKo) ? Math.max(5 * 1000, nextKo - now) : Infinity;
  timer = setTimeout(load, live ? LIVE_POLL_MS : justStarted ? 30 * 1000 : Math.min(IDLE_POLL_MS, untilKo));
}

async function loadGoals(m) {
  if (m.goals || goalsCache.get(m.id)?.final || loadGoals.busy.has(m.id)) return;
  loadGoals.busy.add(m.id);
  try {
    const res = await fetch(`${DATA_URL}?fbgame=${encodeURIComponent(m.id)}`, { headers: { apikey: SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(20000) });
    const d = await res.json();
    // Fehler nicht speichern (sonst bliebe «Keine Angaben» stehen); Schlussstand erst, wenn die Quelle das Spiel als beendet meldet
    if (res.ok && Array.isArray(d?.goals)) goalsCache.set(m.id, { goals: d.goals, final: d.final === true || (d.final == null && m.st === 'ft') });
  } catch { /* beim nächsten Nachladen erneut */ }
  loadGoals.busy.delete(m.id);
  render();
}

loadGoals.busy = new Set();

// ---------- Kopf: Hell/Dunkel und Profil-Kürzel (führt zur Seite «Ich») ----------
const ICON = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
  star: '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
};
const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const currentTheme = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
function themeUi() {
  const dark = currentTheme() === 'dark', btn = $('#themeBtn');
  btn.innerHTML = icon(dark ? 'sun' : 'moon');
  btn.setAttribute('aria-label', dark ? 'Hellen Modus einschalten' : 'Dunklen Modus einschalten');
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach((mt) => { mt.content = bg; });
}
function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  store.set('el-theme', next);
  themeUi();
  renderPage();
}
// Alle Einstellungen stehen auf der Seite «Ich» (Mein Sport); das Kürzel im Kopf und die Leiste unten führen dorthin
$('#profileBtn').textContent = konto.initials(store.get('el-profile-name', ''));
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 3200);
}
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (sheet) closeSheet(); else if (page) closePage(); });

// Stern im Kopf (Handy) und Ansichten im Kopf am Laptop (kopf.js) auf den aktuellen Stand bringen
function markView() {
  const v = mineOnly ? 'mine' : 'all';
  document.querySelectorAll('[data-view]').forEach((x) => { if (x.dataset.view === v) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  $('[data-act="fb-mine"]').setAttribute('aria-pressed', String(mineOnly));
}
function showView(v) {
  mineOnly = v === 'mine'; sel = ''; focusLg = ''; open.clear();
  markView(); mineTable(); render(); loadMine(); scrollTo(0, 0);
}
swipeTeams({ area: '#fbList', own: '.hero-scroll', wide: DASH, view: () => mineTeam, set: setMine });

document.addEventListener('click', (e) => {
  // Links der Teamansicht ohne Neuladen öffnen (mit Zusatztaste wie gewohnt im neuen Tab)
  const link = e.target.closest('.mp-team a');
  if (link && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
    const q = new URLSearchParams(link.search), m = q.get('m') && data?.matches.find((x) => x.id === q.get('m'));
    e.preventDefault();
    if (m) openMatch(m); else if (q.get('team')) openTeam(q.get('team')); else if (q.get('spieler')) openPage({ t: 'pl', id: q.get('spieler'), tab: 'main' });
    return;
  }
  const d = e.target.closest('.fb-day');
  if (d) { sel = d.dataset.d; open.clear(); render(); return; }
  const tab = e.target.closest('[data-view]');
  if (tab) {
    // «Meine» nochmals antippen: zurück zu allen Teams; sonst bleibt das zuletzt gewählte Team
    if (mineOnly && tab.dataset.view === 'mine') mineTeam = 'all';
    showView(tab.dataset.view); return;
  }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'theme') { toggleTheme(); return; }
  // Stern: nur deine Teams, nochmals antippen: wieder alle Spiele
  if (act === 'fb-mine') { mineTeam = 'all'; showView(mineOnly ? 'all' : 'mine'); return; }
  // Leiste unten: aktueller Bereich nach oben; «Tabellen» im Kopf öffnet die Tabelle der Liga deiner Teams
  if (act === 'page-top') { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (act === 'fb-tables') {
    const favLg = (data?.matches || []).filter(isFav).map((m) => m.l).find((l) => TABLE_LEAGUES.has(l) && l !== 'ucl');
    const id = tableLg || favLg || orderedLeagues().find((l) => TABLE_LEAGUES.has(l.id))?.id;
    if (id) openSheet(id, 'table');
    return;
  }
  if (act === 'view') { setMine(e.target.closest('[data-v]').dataset.v); return; }
  if (act === 'fb-fav') { openFav(); return; }
  if (act === 'fb-lu-side') {
    // Nur umschalten, nicht neu zeichnen (Scrollstand und aufgeklappte Spiele bleiben)
    const b = e.target.closest('[data-side]'), box = b.closest('.lu');
    lineupSide.set(b.dataset.id, b.dataset.side);
    box.querySelectorAll('.lu-seg button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    box.querySelectorAll('.lu-t').forEach((p) => { p.hidden = p.dataset.side !== b.dataset.side; });
    return;
  }
  if (act === 'fb-player') { const b = e.target.closest('[data-pid]'); openLineupPlayer(b.dataset.pid, b.dataset.code, b.getAttribute('aria-label')); return; }
  if (act === 'fb-goal') {
    const b = e.target.closest('[data-mid]'), m = data?.matches.find((x) => x.id === b.dataset.mid), n = b.dataset.name.replace(/\s*\(.*\)$/, '');
    if (m?.l === 'pl') openPage({ t: 'pl', id: `${n}|${m.id}`, tab: 'main', n, teams: `${m.h}|${m.a}`, mid: m.id }); else openScorer(b.dataset.mid, b.dataset.name);
    return;
  }
  if (act === 'fb-use-day') { usageDay = Number(e.target.closest('[data-act]').dataset.i) || 0; renderSheet(); return; }
  if (act === 'fb-order') { const b = e.target.closest('[data-id]'); moveLeague(b.dataset.id, Number(b.dataset.dir)); return; }
  if (act === 'fb-order-reset') { leagueOrder = []; store.set('el-fb-order', '[]'); renderSheet(); render(); return; }
  if (act === 'fb-fav-toggle') { toggleFav(e.target.closest('[data-team]').dataset.team); return; }
  if (act === 'fb-dash-pick') { pickLeague(e.target.closest('[data-id]').dataset.id); return; }
  if (act === 'fb-sheet-lg') { const id = e.target.closest('[data-id]').dataset.id; openSheet(id, sheet?.tab === 'scorers' && id !== 'efl' ? 'scorers' : 'table'); return; }
  if (act === 'fb-goto-day') { sel = e.target.closest('[data-d]').dataset.d; open.clear(); delete $('#fbDays').dataset.scrolled; render(); scrollTo({ top: 0 }); return; }
  if (act === 'fb-goto-m') { const m = data?.matches.find((x) => x.id === e.target.closest('[data-id]').dataset.id); if (m) openMatch(m); return; }
  if (act === 'fb-src') { srcOpen = !srcOpen; render(); return; }
  if (act === 'fb-dash-lg') { tableLg = e.target.closest('[data-id]').dataset.id; render(); return; }
  if (act === 'fb-dash-team') { const m = teamGame(e.target.closest('[data-team]').dataset.team); if (m) openMatch(m); return; }
  if (act === 'lg-open') { openLiga(e.target.closest('[data-act]').dataset.to); return; }
  if (act === 'fb-fold') {
    const b = e.target.closest('[data-id]'), { id } = b.dataset;
    lgPeek.delete(id); lgFold = { ...lgFold, [id]: b.getAttribute('aria-expanded') !== 'true' };
    store.set('el-fb-fold', JSON.stringify(lgFold)); render();
    document.querySelector(`.fb-fold[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (act === 'lg-jump') { stopJump(); jumpTo(e.target.closest('[data-to]').dataset.to, true); return; }
  if (act === 'lg-day') { lgDay = Number(e.target.closest('[data-ev]').dataset.ev); renderPage(); return; }
  if (act === 'lg-kind') { lgKind = e.target.closest('[data-tab]').dataset.tab; renderPage(); return; }
  // Premier League: die Tabelle steht auf der Seite der Liga
  if (act === 'fb-table' && e.target.closest('[data-id]').dataset.id === 'pl') { openLiga('t'); return; }
  if (act === 'fb-table') { openSheet(e.target.closest('[data-id]').dataset.id, 'table'); return; }
  if (act === 'fb-sheet-close') { closeSheet(); return; }
  if (act === 'fb-sheet-tab') { openSheet(sheet.id, e.target.closest('[data-tab]').dataset.tab); return; }
  if (act === 'ss-pick' || act === 'ss-xi') {
    const b = e.target.closest('[data-act]');
    if (act === 'ss-pick') coursePick = pickTeam(coursePick || [], Number(b.dataset.code)); else xiDay = Number(b.dataset.ev);
    renderPage();
    if (act === 'ss-xi') loadPl(`xi:${xiDay}`, `fbxi=${xiDay}`).then(() => renderPage());
    return;
  }
  if (act === 'rep-close') { closePage(); return; }
  if (act === 'rep-open') { const m = data?.matches.find((x) => x.id === e.target.closest('[data-id]').dataset.id); if (m) openReport(m); return; }
  if (act === 'fb-team') { openTeam(e.target.closest('[data-team]').dataset.team); return; }
  if (act === 'pl-open') { openPage({ t: 'pl', id: e.target.closest('[data-code]').dataset.code, tab: 'main' }); return; }
  if (act === 'rep-tab') {
    if (!page) return;
    page = { ...page, tab: e.target.closest('[data-tab]').dataset.tab };
    history.replaceState({ ...history.state, page }, '');
    renderPage();
    const m = repGame();
    if (m && hasReport(m)) { if (page.tab !== 'report') loadDetail(m, page.tab); } else loadPage();
    return;
  }
  if (act === 'fb-tab') {
    const el = e.target.closest('[data-tab]'), m = data?.matches.find((x) => x.id === el.dataset.id);
    if (!m) return;
    detailTab.set(m.id, el.dataset.tab); render();
    if (el.dataset.tab !== 'goals') loadDetail(m, el.dataset.tab);
    return;
  }
  if (act === 'fb-live') {
    // Zum Spiel in der Liste springen und Torschützen aufklappen
    const m = data?.matches.find((x) => x.id === e.target.closest('[data-id]').dataset.id);
    if (!m) return;
    openMatch(m);
    return;
  }
  const b = e.target.closest('.fb-match, .fb-hero, .fb-tile');
  if (b) {
    const id = b.dataset.id, rm = data?.matches.find((x) => x.id === id);
    if (rm && hasPage(rm)) { openReport(rm); return; }
    if (open.has(id)) open.delete(id); else open.add(id);
    render();
    const m = data?.matches.find((x) => x.id === id);
    if (m && open.has(id) && m.st !== 'pre' && !m.goals) loadGoals(m);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { load(); pullFav(); } else clearTimeout(timer);
});
// Ganz oben nach unten ziehen lädt die Seite neu (wie im Basketball-Bereich)
function setupPullToRefresh() {
  const THRESHOLD = 70, MAX = 110;
  const ind = document.createElement('div');
  ind.className = 'ptr'; ind.innerHTML = icon('refresh'); ind.setAttribute('aria-hidden', 'true');
  document.body.append(ind);
  let startY = null, startX = 0, dy = 0, busy = false;
  const show = (d) => {
    const pos = Math.min(d, MAX);
    ind.style.transform = `translate(-50%, ${pos - 50}px) rotate(${pos * 3}deg)`;
    ind.style.opacity = String(Math.min(pos / THRESHOLD, 1));
    ind.classList.toggle('is-ready', d >= THRESHOLD);
  };
  const reset = () => { ind.style.transform = ''; ind.style.opacity = ''; ind.classList.remove('is-ready'); };
  window.addEventListener('touchstart', (e) => {
    if (busy || e.touches.length !== 1 || window.scrollY > 0 || sheet || page) return;
    startY = e.touches[0].clientY; startX = e.touches[0].clientX; dy = 0;
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (startY == null) return;
    const y = e.touches[0].clientY - startY, x = e.touches[0].clientX - startX;
    // Seitwärts wischen (Tage, Fallblätter) oder nach oben scrollen: kein Aktualisieren
    if (y <= 0 || Math.abs(x) > y || window.scrollY > 0) { startY = null; reset(); return; }
    dy = y * 0.6;
    show(dy);
  }, { passive: true });
  window.addEventListener('touchend', () => {
    if (startY == null) return;
    startY = null;
    if (dy < THRESHOLD) return reset();
    busy = true;
    ind.classList.add('is-loading');
    ind.style.transform = 'translate(-50%, 20px)';
    ind.style.opacity = '1';
    location.reload();
  });
  window.addEventListener('touchcancel', () => { startY = null; reset(); });
}
// «Neu in der App» (neu.js) verlinkt mit ?zeig=… direkt auf eine Ansicht der Premier League, wenn möglich mit einem deiner Teams
function showNew(what) {
  history.replaceState(null, '', location.pathname);
  if (what === 'stern') { showView('mine'); return; }
  if (what === 'meine') { showView('mine'); const t = myTeams()[0]; if (t) setMine(t.v); return; }
  if (what === 'chancen' || what === 'elf') { openLiga(what === 'elf' ? 'e' : 'x'); return; }
  const pl = (data?.matches || []).filter((m) => m.l === 'pl' && hasPage(m)).sort((a, b) => (a.utc < b.utc ? -1 : 1));
  const next = pl.filter((m) => m.st === 'pre' && Date.parse(m.utc) > Date.now()), done = pl.filter((m) => m.st === 'ft').reverse();
  if (what === 'vorschau' || what === 'bericht') { const l = what === 'bericht' ? done : next, m = l.find(isFav) || l[0]; if (m) { openReport(m); return; } }
  if (what === 'aufstellung') { const m = done.find(isFav) || done[0]; if (m) { openReport(m, 'lineup'); return; } }
  if (what === 'profil') {
    const m = done.find((x) => isFav(x) && x.goals?.length) || done.find((x) => x.goals?.length), g = m?.goals.find((x) => isFavName(x.s === 2 ? m.a : m.h)) || m?.goals[0];
    if (g?.n) { const n = g.n.replace(/\s*\(.*\)$/, ''); openPage({ t: 'pl', id: `${n}|${m.id}`, tab: 'career', n, teams: `${m.h}|${m.a}`, mid: m.id }); return; }
  }
  if (what === 'ausfaelle' || what === 'team') {
    const m = pl.find(isFav) || next[0] || pl[0];
    if (m) { openPage({ t: 'team', id: !isFavName(m.h) && isFavName(m.a) ? m.a : m.h, tab: what === 'team' ? 'main' : 'out' }); return; }
  }
  openLiga();
}
// Aus einer Mitteilung geöffnet (?m=<Spiel>): nach dem Laden zum Spiel springen und Torschützen aufklappen
const openFromPush = new URLSearchParams(location.search).get('m');
DASH.addEventListener('change', () => { if (data) render(); });
themeUi();
load().then(() => {
  if (new URLSearchParams(location.search).get('fav') === '1') { history.replaceState(null, '', location.pathname); openFav(); }
  const q = new URLSearchParams(location.search), st = history.state;
  const blatt = { reihenfolge: 'order', verbrauch: 'usage' }[q.get('blatt')];
  if (blatt) { sheet = { id: blatt, fromMe: true }; renderSheet(); document.querySelector('.fb-sheet-x')?.focus(); if (blatt === 'usage') loadUsage(); return; }
  // Neu geladen: dieselbe Seite wieder zeigen; sonst nach der Adresse
  if (st?.page) { showPage(st.page, st.k); if ($('#fbRep')) return; }
  if (q.get('zeig')) { showNew(q.get('zeig')); return; }
  if (q.get('liga') === 'pl') { openPage({ t: 'lg', id: 'pl' }, false); return; }
  if (q.get('team')) { openPage({ t: 'team', id: q.get('team').slice(0, 60), tab: 'main' }, false); return; }
  if (q.get('spieler')) { const n = q.get('spieler').slice(0, 60), bei = (q.get('bei') || '').slice(0, 120); openPage({ t: 'pl', tab: 'main', ...(bei ? { id: `${n}|${bei}`, n, teams: bei } : { id: n }) }, false); return; }
  const m = openFromPush && data?.matches.find((x) => x.id === openFromPush);
  if (!m) return;
  mineOnly = false; sel = zDate(new Date(m.utc)); open.add(m.id); lgPeek.add(m.l);
  // Mitteilung «Aufstellung»: gleich den Reiter Aufstellung öffnen
  const tab = new URLSearchParams(location.search).get('tab') === 'lineup' ? 'lineup' : '';
  if (tab) detailTab.set(m.id, tab);
  render();
  if (hasPage(m)) { openReport(m, tab || 'report', false); return; }
  if (tab) loadDetail(m, tab); else if (!m.goals) loadGoals(m);
  gameEl(m.id)?.scrollIntoView({ block: 'center' });
});
pullFav();
setupPullToRefresh();

// Eigene Web-App „Fussball“ (fussball/manifest.webmanifest): derselbe Offline-Speicher wie der Basketball-Bereich
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
}

// Spielerfoto in der Aufstellung lädt nicht: zurück zum Kreis mit Nummer
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.classList.contains('mp-ph')) { img.remove(); return; } // Teamansicht: nur die Zahl zeigen
  if (!img.classList.contains('ph')) return;
  img.parentElement?.classList.remove('photo');
  img.remove();
}, true);
