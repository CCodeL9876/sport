// Gemeinsames für die Seiten über der Spielliste: Spielbericht (bericht.js), Team (team.js) und Spieler (spieler.js)
import { kitOfName } from '../teamfarben.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PL = 'https://resources.premierleague.com/premierleague25';
export const photoUrl = (code) => `${PL}/photos/players/110x140/${Number(code)}.png`;
export const spaced = (n) => String(n).replace(/\.(?=\p{L})/u, '. '); // FPL schreibt «B.Fernandes»
const SHORT = { 'Brighton & Hove Albion': 'Brighton', 'AFC Bournemouth': 'Bournemouth', 'Manchester United': 'Man United', 'Manchester City': 'Man City', 'Tottenham Hotspur': 'Tottenham', 'Nottingham Forest': 'Nottingham', 'Newcastle United': 'Newcastle', 'Leeds United': 'Leeds', 'Coventry City': 'Coventry', 'Hull City': 'Hull', 'Ipswich Town': 'Ipswich' };
export const short = (n) => SHORT[n] || n;
export const count = (n, one, many) => `${Number(n) || 0} ${Number(n) === 1 ? one : many}`;
export const comma = (x, d = 2) => Number(x).toFixed(d).replace('.', ',').replace('-', '−');
// Rundes Foto; lädt es nicht, bleibt der Anfangsbuchstabe (Fehlerbehandlung für «img.ph» in fussball.js)
export const face = (code, name) => `<span class="rp-ph${code ? ' photo' : ''}"><b>${esc(spaced(name).replace(/^.*\. /, '').slice(0, 1))}</b>${code ? `<img class="ph" src="${photoUrl(code)}" alt="" loading="lazy">` : ''}</span>`;
export const crest = (code) => `<span class="rp-crest">${code ? `<img src="${PL}/badges/${Number(code)}.svg" alt="" loading="lazy">` : ''}</span>`;
export const card = (title, body, sub = '') => `<section class="rp-card"><h3>${title}${sub ? `<small>${sub}</small>` : ''}</h3>${body}</section>`;
export const note = (t) => `<p class="rp-note">${t}</p>`;
export const topBar = (title) => `<div class="rp-top"><button type="button" class="rp-back" data-act="rep-close" aria-label="Zurück"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h2 id="repTitle">${esc(title)}</h2></div>`;
export const tabBar = (list, cur) => `<div class="fb-seg rp-tabs" role="tablist">${list.map(([k, t]) => `<button type="button" role="tab" data-act="rep-tab" data-tab="${k}" aria-selected="${k === cur}">${t}</button>`).join('')}</div>`;
// Helle Schrift- und Vereinsfarben (z. B. Gelb auf Blau) als Fläche mit weisser Schrift, wie beim Spiel des Tages
export const deep = (k) => (k[1] === '#ffffff' || k[1] === '#111111' || k[0].startsWith('#1') ? k : [k[1], '#ffffff']);
export const teamKit = (name) => deep(kitOfName(name));

export const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const parts = new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
export function dateOf(utc, time = false) {
  const d = new Date(utc); if (!utc || Number.isNaN(d.getTime())) return 'noch offen';
  const o = Object.fromEntries(parts.formatToParts(d).map((x) => [x.type, x.value]));
  return `${Number(o.day)}. ${MON[Number(o.month) - 1]}${time ? `, ${o.hour}:${o.minute}` : ''}`;
}
// «2003-05-03» → «3. Mai 2003»
const LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export function longDate(iso) { const x = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return x && LONG[Number(x[2]) - 1] ? `${Number(x[3])}. ${LONG[Number(x[2]) - 1]} ${x[1]}` : ''; }
// Verletzungsmeldung von FPL auf Deutsch → { what, when, level: 'ok' | 'md' | 'no' }; null = fit
const BODY = { knee: 'Knie', hamstring: 'Oberschenkel', thigh: 'Oberschenkel', ankle: 'Knöchel', calf: 'Wade', groin: 'Leiste', achilles: 'Achillessehne', hip: 'Hüfte', foot: 'Fuss', muscular: 'Muskel', muscle: 'Muskel', head: 'Kopf', back: 'Rücken', leg: 'Bein', shin: 'Schienbein', shoulder: 'Schulter',
  wrist: 'Handgelenk', hand: 'Hand', arm: 'Arm', elbow: 'Ellbogen', rib: 'Rippe', toe: 'Zeh', neck: 'Nacken', quad: 'Oberschenkel', abdominal: 'Bauch', chest: 'Brust', eye: 'Auge', face: 'Gesicht', facial: 'Gesicht', heel: 'Ferse', unspecified: 'Verletzt', illness: 'Krank', knock: 'Prellung', concussion: 'Gehirnerschütterung' };
const MONTH = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
// Tag der Rückkehr aus der Meldung («Expected back 16 Jan», ohne Jahr) als Zeitpunkt nahe beim Datum near; NaN = offen
export function backOn(p, near) {
  const x = /(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.exec(String(p.news || '')), t = Date.parse(near);
  if (!x) return NaN;
  const y = new Date(t).getUTCFullYear(), all = [y - 1, y, y + 1].map((k) => Date.UTC(k, MONTH[x[2].toLowerCase()], Number(x[1])));
  return all.sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
}
export function injury(p) {
  if (!['d', 'i', 's', 'n'].includes(p.st)) return null;
  const t = String(p.news || ''), day = /(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.exec(t), date = day ? `${Number(day[1])}. ${MON[MONTH[day[2].toLowerCase()]]}` : '';
  const word = (/^[a-z]+/i.exec(t)?.[0] || '').toLowerCase();
  const what = p.st === 's' || /suspen/i.test(t) ? 'Gesperrt' : p.st === 'n' || /ineligible/i.test(t) ? 'Nicht spielberechtigt' : /fitness/i.test(t) ? 'Trainingsrückstand' : BODY[word] || 'Fraglich';
  if (date) return { what, when: `${what === 'Gesperrt' ? 'bis' : 'ab'} ${date}`, level: 'no' };
  const ch = Number(p.ch) || Number(/(\d+)% chance/.exec(t)?.[1]) || 0;
  if (ch === 100) return null;
  return ch ? { what, when: `${ch} %`, level: ch >= 75 ? 'ok' : 'md' } : { what, when: 'offen', level: 'no' };
}
// Ausgang eines Spiels als Klasse; Schwierigkeit des Gegners (FPL, 1 bis 5) als Text und Klasse
export const resOf = (g) => (g.us > g.them ? 'w' : g.us < g.them ? 'l' : 'd');
export const hard = (d) => (d <= 2 ? ['leicht', 'ok'] : d === 3 ? ['mittel', 'md'] : ['schwer', 'no']);
export const chip = (i) => `<em class="rp-chip ${i.level}">${esc(i.when)}</em>`;
