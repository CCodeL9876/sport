// Seite «Premier League»: alles zur Liga untereinander, mit Sprungleiste. Einstieg ist der violette Kopf über den Spielen der Liga.
// Daten: Spiele aus ?fb=1, Tabelle aus ?fbleague=, Chancen/Verlauf aus ?fbseason=pl, Elf aus ?fbxi=, Ausfälle/Torschützen/Vorlagen/Spieltage
// aus ?fbliga=pl (supabase/functions/fussball). Laden und Zustand in fussball.js
import { esc, count, crest, face, short, spaced, injury, chip, dateOf } from './seiten.js';

const LOCAL = { 'Crystal Palace': 'Palace' }; // in den schmalen Spielzeilen
const brief = (n) => LOCAL[n] || short(n);
const wait = '<p class="fb-x-note">Lade …</p>', none = '<p class="fb-x-note">Gerade nicht verfügbar.</p>';
const SECTIONS = [['g', 'Spieltag'], ['t', 'Tabelle'], ['x', 'Chancen'], ['c', 'Verlauf'], ['e', 'Elf der Woche'], ['s', 'Torschützen'], ['o', 'Ausfälle'], ['m', 'Teams']];
const box = (id, title, body, side = '') => `<section class="lg-sec" data-sec="${id}"><header><h3>${title}</h3>${side}</header>${body}</section>`;

// Kopf der Premier League auf der Hauptseite: führt zur Seite der Liga, Knöpfe springen direkt zum Abschnitt; rows = Spiele des Tages
export const entryHtml = (text, rows = '') => `<section class="fb-group lg-box"><div class="lg-head"><button type="button" class="lg-entry" data-act="lg-open"><img class="lg-logo" src="pl.svg" alt="" width="28" height="34"><span><b>Premier League</b><small>${esc(text)}</small></span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button><div class="lg-quick">${[['t', 'Tabelle'], ['x', 'Chancen'], ['e', 'Elf der Woche']].map(([to, t]) => `<button type="button" data-act="lg-open" data-to="${to}">${t}</button>`).join('')}</div></div>${rows}</section>`;

// day = { ev, list, prev, next }; ev = 0: Spieltag unbekannt (Angaben der Funktion fehlen), dann einfach die nächsten Spiele
function gamesHtml(day, h) {
  if (!day.list.length) return '<p class="fb-x-note">Zurzeit sind keine Spiele angesetzt.</p>';
  let last = '';
  return day.list.map((m) => {
    const d = h.day(m), head = d === last ? '' : `<h4>${esc(d)}</h4>`, score = m.hs != null && m.as != null && m.st !== 'pre', live = m.st === 'live' || m.st === 'ht';
    last = d;
    const mid = m.st === 'off' ? 'verlegt' : score ? `${esc(m.hs)}:${esc(m.as)}` : esc(h.time(m));
    const state = m.st === 'ht' ? 'Pause' : live ? (m.min ? `${esc(m.min)}'` : 'läuft') : '';
    const inner = `<b>${esc(brief(m.h))}</b>${h.logo(m.hl)}<span class="${live ? 'live' : ''}${m.st === 'off' ? 'off' : ''}">${mid}${state ? `<small>${state}</small>` : ''}</span>${h.logo(m.al)}<b>${esc(brief(m.a))}</b>`;
    return `${head}${m.st === 'off' ? `<div class="lg-g">${inner}</div>` : `<button type="button" class="lg-g" data-act="rep-open" data-id="${esc(m.id)}" aria-label="${esc(`${m.h} gegen ${m.a}, ${score ? `${m.hs}:${m.as}` : h.time(m)}`)}">${inner}</button>`}`;
  }).join('');
}
const dayNav = (d) => (d.ev ? `<span class="lg-nav"><button type="button" data-act="lg-day" data-dir="l" data-ev="${Number(d.prev)}" aria-label="Spieltag zurück"${d.prev ? '' : ' disabled'}>‹</button><button type="button" data-act="lg-day" data-dir="r" data-ev="${Number(d.next)}" aria-label="Spieltag vor"${d.next ? '' : ' disabled'}>›</button></span>` : '');

const who = (p, sub) => `<span class="rp-who"><b>${esc(spaced(p.n))}</b><small>${sub}</small></span>`;
// Rangliste mit geteilten Plätzen; k = 'g' (Tore) oder 'a' (Vorlagen)
function rankHtml(list, k) {
  return `<ul class="rp-list">${list.slice(0, 10).map((p) => `<li><button type="button" class="rp-row" data-act="pl-open" data-code="${Number(p.code)}"><i class="lg-rk">${1 + list.filter((x) => x[k] > p[k]).length}</i>${face(p.code, p.n)}${who(p, `${esc(p.t)}, ${k === 'g' ? count(p.a, 'Vorlage', 'Vorlagen') : count(p.g, 'Tor', 'Tore')}`)}<em class="lg-v">${Number(p[k])}</em></button></li>`).join('')}</ul>`;
}
// Ersatz aus der allgemeinen Torschützenliste (ohne Fotos und Profile), solange ?fbliga fehlt
const plainHtml = (rows) => `<ul class="rp-list">${rows.slice(0, 10).map((r) => `<li class="rp-row lg-plain"><i class="lg-rk">${esc(r.rank)}</i>${who(r, esc(r.team || ''))}<em class="lg-v">${esc(r.g)}</em></li>`).join('')}</ul>`;
function scoreHtml(d, scorers, kind) {
  if (d?.available) return `<div class="fb-seg lg-kind" role="tablist" aria-label="Rangliste">${[['g', 'Tore'], ['a', 'Vorlagen']].map(([k, t]) => `<button type="button" role="tab" data-act="lg-kind" data-tab="${k}" aria-selected="${k === kind}">${t}</button>`).join('')}</div>${rankHtml(kind === 'a' ? d.assists : d.scorers, kind)}`;
  if (!d || !scorers) return wait;
  return scorers.available && scorers.rows?.length ? plainHtml(scorers.rows) : none;
}
function outHtml(d) {
  if (!d) return wait;
  if (!d.available) return none;
  const list = d.outs.map((p) => ({ p, i: injury(p) })).filter((x) => x.i);
  if (!list.length) return '<p class="fb-x-note">Zurzeit fehlt niemand von Bedeutung.</p>';
  const facts = (p) => [p.g ? count(p.g, 'Tor', 'Tore') : '', p.a ? count(p.a, 'Vorlage', 'Vorlagen') : ''].filter(Boolean).join(', ');
  return `<ul class="rp-list">${list.slice(0, 8).map(({ p, i }) => `<li><button type="button" class="rp-row" data-act="pl-open" data-code="${Number(p.code)}">${face(p.code, p.n)}${who(p, esc([brief(p.t), i.what, facts(p)].filter(Boolean).join(', ')))}${chip(i)}</button></li>`).join('')}</ul><p class="rp-note">Geordnet nach Spielzeit, Toren und Vorlagen. Prozent: Chance auf einen Einsatz im nächsten Spiel. Alle Ausfälle stehen auf der Teamseite.</p>`;
}
const teamsHtml = (teams) => `<div class="lg-teams">${[...teams].sort((a, b) => a.n.localeCompare(b.n, 'de')).map((t) => `<button type="button" data-act="fb-team" data-team="${esc(t.n)}">${crest(t.code)}<span>${esc(brief(t.n))}</span></button>`).join('')}</div>`;

// h = Hilfen aus fussball.js: day(Spiel), time(Spiel), logo(Adresse)
export function leagueHtml({ sub, day, table, season, chance, course, eleven, d, scorers, kind, h }) {
  const s = (html) => (!season ? wait : !season.available ? none : html());
  return `<div class="lg-page"><header class="lg-top"><button type="button" class="lg-back" data-act="rep-close" aria-label="Zurück"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><div><h2 id="repTitle">Premier League</h2><p>${esc(sub)}</p></div></header>
    <nav class="lg-jump" aria-label="Abschnitte">${SECTIONS.map(([k, t]) => `<button type="button" data-act="lg-jump" data-to="${k}">${t}</button>`).join('')}</nav>
    <div class="lg-in">${box('g', day.ev ? `${Number(day.ev)}. Spieltag` : 'Nächste Spiele', gamesHtml(day, h), dayNav(day))}
      ${box('t', 'Tabelle', table)}${box('x', 'Chancen', s(chance))}${box('c', 'Verlauf', s(course))}${box('e', 'Elf der Woche', eleven)}
      ${box('s', kind === 'a' && d?.available ? 'Vorlagen' : 'Torschützen', scoreHtml(d, scorers, kind))}${box('o', 'Wer fehlt?', outHtml(d))}${box('m', 'Alle Teams', s(() => teamsHtml(season.teams)))}</div>
    <p class="rp-src">Quellen: Big Balls, Fantasy Premier League, football-data.co.uk</p></div>`;
}
// Text der Einstiegskarte: dein Team, sonst das nächste Spiel. rank = Platz oder 0, m = laufendes oder nächstes Spiel
export function entryText({ team, rank, m, when, live }) {
  if (!m) return team && rank ? `${short(team)} auf Platz ${rank}` : 'Tabelle, Chancen, Elf der Woche';
  if (!team) return live ? `${brief(m.h)} gegen ${brief(m.a)} läuft` : `${when}: ${brief(m.h)} gegen ${brief(m.a)}`;
  const home = m.h.toLowerCase() === team.toLowerCase(), opp = brief(home ? m.a : m.h), w = when.startsWith('Heute') || when.startsWith('Morgen') ? when[0].toLowerCase() + when.slice(1).replace(/ .*/, '') : `am ${dateOf(m.utc)}`;
  return `${short(team)}${rank ? ` auf Platz ${rank}` : ''}, ${live ? 'spielt gerade' : w} ${home || live ? 'gegen' : 'bei'} ${opp}`;
}
