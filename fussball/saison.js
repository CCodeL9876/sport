// Ansichten im Tabellen-Blatt der Premier League: Tabelle nach Chancen, Saisonverlauf und Elf der Woche.
// Daten: ?fbseason=pl und ?fbxi=<Spieltag> (supabase/functions/fussball); Laden und Zustand in fussball.js
import { esc, count, crest, face, short, spaced } from './seiten.js';

const ROW = 30; // Zeilenhöhe in px, auch in fussball.css (.ss-t)
const JUMP = 5; // ab so vielen Plätzen Unterschied hervorgehoben
export const viewBar = (cur) => `<div class="fb-seg ss-view" role="tablist" aria-label="Ansicht der Tabelle">${[['p', 'Punkte'], ['x', 'Chancen'], ['c', 'Verlauf']].map(([k, t]) => `<button type="button" role="tab" data-act="ss-view" data-tab="${k}" aria-selected="${k === cur}">${t}</button>`).join('')}</div>`;

// Links der Platz nach Punkten, rechts der Platz nach erwarteten Punkten, dazwischen Linien
export function chanceHtml(d) {
  const list = d.teams.filter((t) => t.c);
  if (!list.length) return '<p class="fb-x-note">Für diese Saison gibt es noch keine Angaben zu den Chancen.</p>';
  const kind = (t) => (t.c.r - t.c.xr >= JUMP ? 'up' : t.c.xr - t.c.r >= JUMP ? 'dn' : ''), y = (r) => (r - 0.5) * ROW, H = list.length * ROW;
  const line = [...list].sort((a, b) => Math.abs(a.c.r - a.c.xr) - Math.abs(b.c.r - b.c.xr)).map((t) => `<path class="${kind(t)}" d="M0 ${y(t.c.r)}C50 ${y(t.c.r)} 50 ${y(t.c.xr)} 100 ${y(t.c.xr)}"/>`).join('');
  const left = [...list].sort((a, b) => a.c.r - b.c.r).map((t) => `<button type="button" class="ss-t ${kind(t)}" data-act="fb-team" data-team="${esc(t.n)}" aria-label="${esc(t.n)}, nach Punkten Platz ${t.c.r}, nach Chancen Platz ${t.c.xr}"><span>${esc(short(t.n))}</span>${crest(t.code)}<b>${t.c.r}</b></button>`).join('');
  const right = [...list].sort((a, b) => a.c.xr - b.c.xr).map((t) => `<button type="button" tabindex="-1" class="ss-t ${kind(t)}" data-act="fb-team" data-team="${esc(t.n)}"><b>${t.c.xr}</b>${crest(t.code)}<span>${esc(short(t.n))}</span></button>`).join('');
  const gap = d.n - d.xn;
  return `<section class="ss-box"><p class="ss-note">Rechts steht die Tabelle, wie sie nach der Qualität der Torchancen aussehen müsste.</p>
    <div class="ss-slope"><h4>Nach Punkten</h4><h4>Nach Chancen</h4><div class="ss-l">${left}</div><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${line}</svg><div class="ss-r" aria-hidden="true">${right}</div></div>
    <p class="ss-note"><i class="ss-k up"></i>müsste deutlich höher stehen<br><i class="ss-k dn"></i>steht deutlich höher als verdient${gap > 0 ? `<br>${count(gap, 'Spiel ist', 'Spiele sind')} noch nicht eingerechnet.` : ''}</p></section>
    <p class="fb-x-src">Quelle: football-data.co.uk, eigene Berechnung</p>`;
}

// Tabellenplatz nach jedem Spieltag; sel = Codes der gewählten Teams (eines oder zwei)
export function courseHtml(d, sel) {
  const n = d.rounds.length, W = 332, H = 304, X = (i) => (n > 1 ? 24 + i * (292 / (n - 1)) : 170), Y = (r) => 10 + (r - 1) * (274 / Math.max(1, d.teams.length - 1));
  const pick = sel.map((c) => d.teams.find((t) => t.code === c)).filter(Boolean), last = d.teams.length;
  const line = (t, c) => `<polyline class="${c}" points="${t.r.map((r, i) => `${X(i).toFixed(1)},${Y(r).toFixed(1)}`).join(' ')}"/>${c ? `<circle class="${c}" cx="${X(n - 1).toFixed(1)}" cy="${Y(t.r.at(-1)).toFixed(1)}" r="6"/>` : ''}`;
  const ticks = [...new Set([0, Math.round((n - 1) / 3), Math.round((n - 1) * 2 / 3), n - 1])];
  const text = pick.map((t) => `${short(t.n)}: bester Platz ${Math.min(...t.r)}, schlechtester Platz ${Math.max(...t.r)}.`).join(' ');
  const gap = pick.length > 1 ? Math.abs(pick[0].p.at(-1) - pick[1].p.at(-1)) : 0;
  return `<section class="ss-box ss-course"><div><h4>${pick.map((t, i) => `<span class="${i ? 'z' : 'a'}">${esc(short(t.n))}, ${t.r.at(-1)}. Platz</span>`).join('')}</h4>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Tabellenplatz nach jedem Spieltag. ${text}`)}">${[1, 5, 10, 15, 20].filter((r) => r <= last).map((r) => `<text x="14" y="${(Y(r) + 4).toFixed(1)}" text-anchor="end">${r}</text>`).join('')}${ticks.map((i) => `<text x="${X(i).toFixed(1)}" y="302" text-anchor="middle">${d.rounds[i]}</text>`).join('')}
        ${d.teams.filter((t) => !pick.includes(t)).map((t) => line(t, '')).join('')}${pick[1] ? line(pick[1], 'z') : ''}${pick[0] ? line(pick[0], 'a') : ''}</svg>
      <p class="ss-note">${esc(text)}${pick.length > 1 ? ` ${gap ? `Abstand heute: ${count(gap, 'Punkt', 'Punkte')}.` : 'Beide haben gleich viele Punkte.'}` : ''}</p></div>
    <div><h4>Teams wählen<small>zwei auf einmal</small></h4><div class="ss-pick">${d.teams.map((t) => `<button type="button" data-act="ss-pick" data-code="${Number(t.code)}" aria-pressed="${sel.includes(t.code)}" aria-label="${esc(t.n)}" title="${esc(t.n)}">${crest(t.code)}</button>`).join('')}</div></div></section>
    <p class="fb-x-src">Quelle: Fantasy Premier League</p>`;
}
// Team antippen: gewähltes abwählen (eines bleibt), sonst das zweite ersetzen
export function pickTeam(sel, code) {
  if (sel.includes(code)) return sel.length > 1 ? sel.filter((c) => c !== code) : sel;
  return [sel[0], code].filter((c) => c != null);
}

// Elf der Woche auf dem Spielfeld, Sturm oben
export function elevenHtml(d) {
  const nav = (ev, on, sign, label) => `<button type="button" data-act="ss-xi" data-dir="${sign === '‹' ? 'l' : 'r'}" data-ev="${ev}" aria-label="${label}"${on ? '' : ' disabled'}>${sign}</button>`;
  const man = (p) => `<button type="button" data-act="pl-open" data-code="${Number(p.code)}" aria-label="${esc(`${spaced(p.n)}, ${p.t}, ${count(p.p, 'Punkt', 'Punkte')}`)}"><span>${face(p.code, p.n)}${crest(p.tc)}</span><b>${esc(spaced(p.n))}</b><small>${Number(p.p)}</small></button>`;
  const field = d.team ? [4, 3, 2, 1].map((pos) => `<div>${d.team.filter((p) => p.pos === pos).map(man).join('')}</div>`).join('') : '';
  return `<section class="ss-xi"><div class="ss-day">${nav(d.ev - 1, d.ev > 1, '‹', 'Spieltag zurück')}<b aria-live="polite">${Number(d.ev)}. Spieltag</b>${nav(d.ev + 1, d.ev < d.last, '›', 'Spieltag vor')}</div>
    ${field ? `<div class="ss-field"><svg viewBox="0 0 358 520" preserveAspectRatio="none" aria-hidden="true"><path d="M12 12H346V508H12ZM12 260H346M110 12V72H248V12M110 508V448H248V508"/><ellipse cx="179" cy="260" rx="46" ry="46"/></svg>${field}</div>
    <p class="ss-note">Die Zahl sind die Punkte der offiziellen Spielwertung. Antippen öffnet das Spielerprofil.</p>` : `<p class="fb-x-note">${d.wait ? 'Lade …' : 'Für diesen Spieltag gerade nicht verfügbar.'}</p>`}</section>
    <p class="fb-x-src">Quelle: Fantasy Premier League</p>`;
}
