// Seite «Ich»: alle Einstellungen der App an einem Ort, in Gruppen, Schalter und Auswahl direkt in der Zeile.
// Hier steht nur die Darstellung; Klicks (data-act, data-set) behandelt meinsport.js. Stile: .me-* in meinsport.css
import { esc } from '../fussball/seiten.js';
const P = { team: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M5 19l1.400-1.400M17.600 6.400L19 5', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.800v.2', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', home: 'M4 11l8-7 8 7v9H4z', shirt: 'M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0', list: 'M4 7h16M4 12h16M4 17h10', bars: 'M4 20V10M10 20V4M16 20v-7M22 20H2', out: 'M14 4h5v16h-5M4 12h11M11 8l4 4-4 4', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', ball: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8l4 3-1.500 4.500h-5L8 11z', bb: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3v18M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12', neu: 'M12 3l2.500 6.500L21 12l-6.500 2.500L12 21l-2.500-6.500L3 12l6.500-2.500z' };
const ic = (k) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
const text = (t, small) => `<span>${t}${small ? `<small>${esc(small)}</small>` : ''}</span>`;
// Zeilen: Weiter zu etwas (Knopf oder Link), Schalter, Auswahl aus einer Liste, Auswahl nebeneinander
const go = (icon, t, act, value = '') => `<button type="button" class="me-r" data-act="${act}">${ic(icon)}${text(t)}<em>${esc(value)}</em><i aria-hidden="true">›</i></button>`;
const link = (icon, t, href) => `<a class="me-r" href="${href}">${ic(icon)}${text(t)}<i aria-hidden="true">›</i></a>`;
const run = (icon, t, act) => `<button type="button" class="me-r" data-act="${act}">${ic(icon)}${text(t)}</button>`;
const sw = (icon, t, key, on, small = '', off = false) => `<button type="button" class="me-r" role="switch" aria-checked="${on}" data-set="${key}"${off ? ' disabled' : ''}>${ic(icon)}${text(t, small)}<b class="me-sw" aria-hidden="true"></b></button>`;
const pick = (icon, t, key, now, opts, small = '') => `<label class="me-r">${ic(icon)}${text(t, small)}<select data-set="${key}">${opts.map(([v, n]) => `<option value="${esc(v)}"${v === now ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
const seg = (icon, t, key, now, opts) => `<div class="me-r${opts.length > 2 ? ' wide' : ''}">${ic(icon)}<span>${t}</span><div class="me-seg" role="group" aria-label="${t}">${opts.map(([v, n]) => `<button type="button" data-set="${key}" data-v="${v}" aria-pressed="${v === now}">${n}</button>`).join('')}</div></div>`;
const group = (t, rows) => `<section><h3>${t}</h3><div class="me-l">${rows.filter(Boolean).join('')}</div></section>`;

// App-Symbol: Bild und Name; das Symbol selbst setzt symbol.js
export const SYMBOLS = [['halb', 'Halb und halb', 'icon.svg'], ...[['diagonal', 'Diagonal'], ['ball', 'Ein Ball'], ['euroleague', 'EuroLeague']].map(([v, n]) => [v, n, `symbole/${v}.svg`])];
const symbols = (want, app, now = SYMBOLS.some(([v]) => v === want) ? want : 'halb') => `<div class="me-sy" role="group" aria-label="App-Symbol">${SYMBOLS.map(([v, n, src]) => `<button type="button" data-set="symbol" data-v="${v}" aria-pressed="${v === now}"><img src="${src}" alt="" width="60" height="60">${n}</button>`).join('')}</div>
  <p class="me-p">${app ? 'Das iPhone übernimmt das Symbol nur beim Hinzufügen: Symbol wählen, Link kopieren und in Safari öffnen. Dort auf «Teilen», dann «Zum Home-Bildschirm». Das alte Symbol kannst du danach löschen.' : 'Symbol wählen, dann im Browser auf «Teilen» und «Zum Home-Bildschirm». Das alte Symbol kannst du danach löschen.'}</p>`;

// s: { name, initials, teams, crests (fertiges HTML), main, mains, start, starts, theme, look, spoiler, push: { busy, why, on, kinds } }
export function mePage(s) {
  const p = s.push, k = p.on && p.kinds;
  return `<h2 class="me-h">Ich</h2>
    <div class="me-top"><b aria-hidden="true">${esc(s.initials)}</b><div><strong>${esc(s.name)}</strong><span>${s.teams} ${s.teams === 1 ? 'Team' : 'Teams'}</span></div><div class="me-cr" aria-hidden="true">${s.crests}</div></div>
    <div class="me-g">${group('Teams und Start', [go('team', 'Teams wählen', 'add-team', s.teams),
      s.look === 'trikot' && s.mains.length > 1 && pick('shirt', 'Hauptteam', 'main', s.main, s.mains, 'Seine Farbe prägt die App'),
      link('list', 'Reihenfolge der Ligen', 'fussball/?blatt=reihenfolge'), pick('home', 'Start der App', 'start', s.start, s.starts)])}
    ${group('Darstellung', [seg('sun', 'Helligkeit', 'theme', s.theme, [['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']]), seg('shirt', 'Ansicht', 'look', s.look, [['klassisch', 'Klassisch'], ['trikot', 'Trikot']]),
      sw('eye', 'Spoilerschutz', 'spoiler', s.spoiler, 'Resultate erst nach einem Tipp zeigen')])}
    ${group('App-Symbol', [symbols(s.symbol, s.app), run('link', 'Link mit diesem Symbol kopieren', 'copy-symbol')])}
    ${group('Mitteilungen', [sw('bell', 'Auf diesem Gerät', 'push', p.on, p.why || (p.on ? '' : 'Tore und Resultate deiner Teams'), p.busy || (Boolean(p.why) && !p.on)),
      k && sw('ball', 'Fussball: Tore', 'k:goal', k.goal), k && sw('ball', 'Fussball: Aufstellung', 'k:lineup', k.lineup), k && sw('ball', 'Fussball: Anpfiff, Halbzeit, Schluss', 'k:phase', k.phase),
      k && sw('bb', 'Basketball: Viertel', 'k:quarter', k.quarter), k && sw('bb', 'Basketball: Endstand', 'k:final', k.final), p.on && run('bell', 'Testmeldung senden', 'push-test')])}
    ${group('Hilfe', [go('neu', 'Was ist neu', 'neu-open'), link('help', 'Einführung Basketball', 'basketball/euroleague/?intro=1'), link('bars', 'Kennzahlen erklärt', 'basketball/euroleague/kennzahlen.html')])}
    ${group('Profil und Geräte', [go('lock', 'PIN und Geräte', 'pf-open'), run('link', 'Link für Home-App kopieren', 'copy-link'), link('bars', 'API-Verbrauch', 'fussball/?blatt=verbrauch'), run('out', 'Profil abmelden', 'profile-logout'), run('out', 'Von diesem Gerät abmelden', 'logout')])}</div>`;
}
