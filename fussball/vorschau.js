// Spielvorschau (zurzeit Premier League): dieselbe Seite wie der Spielbericht, solange das Spiel noch nicht läuft. Vier Fragen, jede mit
// dem Ergebnis im Titel. Daten: ?fbpreview= (supabase/functions/fussball); Laden und Navigation in fussball.js
import { kitOfName, pair } from '../teamfarben.js';
import { esc, card, comma, count, crest, deep, injury, backOn, note, short, spaced, tabBar, topBar } from './seiten.js';
import { inkOf } from './bericht.js';

// Balken: Ausweichtrikots in Weiss bleiben auf dunklem Grund weiss statt grau
const barInk = (k, bg) => (k[0] === '#ffffff' && bg !== '#eef5f0' ? k[0] : inkOf(k, bg));

const resOf = (g) => (g.us > g.them ? 'w' : g.us < g.them ? 'l' : 'd');
const points = (t) => t.form.reduce((a, g) => a + (g.us > g.them ? 3 : g.us === g.them ? 1 : 0), 0);
const qa = (q, a, body) => `<section class="rp-card pv-q"><p>${q}</p><h3>${esc(a)}</h3>${body}</section>`;
const MON = ['Jan.', 'Feb.', 'März', 'April', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];

// ---------- Wer ist besser drauf? ----------
export function formText(h, a) {
  const x = points(h), y = points(a), n = Math.min(h.form.length, a.form.length);
  if (x === y) return `Beide holten ${count(x, 'Punkt', 'Punkte')} aus ${n === 1 ? 'dem letzten Spiel' : `den letzten ${n} Spielen`}`;
  const [t, p, o, q] = x > y ? [h, x, a, y] : [a, y, h, x];
  return `${short(t.n)}: ${count(p, 'Punkt', 'Punkte')} aus ${count(t.form.length, 'Spiel', 'Spielen')}, ${short(o.n)} ${q}`;
}
const WORD = { w: 'Sieg', d: 'Unentschieden', l: 'Niederlage' };
const chips = (t) => `<div class="pv-form">${crest(t.code)}<div class="rp-form">${t.form.map((g) => `<div class="rp-f ${resOf(g)}" role="img" aria-label="${WORD[resOf(g)]} ${esc(g.us)}:${esc(g.them)} ${g.home ? 'gegen' : 'bei'} ${esc(g.os)}"><b>${esc(g.us)}:${esc(g.them)}</b><small>${esc(g.os)}</small></div>`).join('')}</div></div>`;

// ---------- Wo entscheidet sich das Spiel? ----------
// Der Angriff, der am meisten Platz bekommt: eigene Chancen und zugelassene Chancen des Gegners, verglichen mit dem Ligaschnitt
export function keyDuel(h, a, avg) {
  const duel = (att, def) => ({ att, def, v: (att.xg.f + def.xg.a) / 2 });
  const [top, low] = [duel(h, a), duel(a, h)].sort((x, y) => y.v - x.v), L = avg || 1.4;
  if (top.v >= L * 1.12) return { ...top, title: `Viel Platz für den Angriff von ${short(top.att.n)}` };
  if (low.v <= L * 0.82) return { ...low, title: `Wenig Chancen für ${short(low.att.n)}` };
  return { ...top, title: 'Kein Angriff hat klare Vorteile' };
}
function duelNote({ att, def, v }, avg) {
  const L = avg || 1.4, more = (r, one, many) => (r === 1 ? 'Kein Team' : r === 2 ? 'Nur ein Team' : `Nur ${r - 1} Teams`) + (r > 2 ? many : one);
  if (v >= L && def.xg.ra <= 6 && def.xg.ra <= att.xg.rf) return `${more(def.xg.ra, ' lässt', ' lassen')} mehr Chancen zu als ${short(def.n)}.`;
  if (v >= L && att.xg.rf <= 6) return `${more(att.xg.rf, ' erspielt', ' erspielen')} sich mehr Chancen als ${short(att.n)}.`;
  return avg ? `Im Schnitt der Liga sind es ${comma(avg, 1)}.` : '';
}
function duelCard(h, a, avg) {
  const k = keyDuel(h, a, avg), max = Math.max(2.4, k.att.xg.f, k.def.xg.a), home = k.att === h;
  const bar = (t, verb, v, c) => `<p>${esc(short(t.n))} ${verb}<b>${comma(v, 1)}</b></p><div><i style="width:${(v / max * 100).toFixed(0)}%;background:var(--${c})"></i></div>`;
  return qa('Wo entscheidet sich das Spiel?', k.title, `<div class="pv-bars">${bar(k.att, 'erspielt sich', k.att.xg.f, home ? 'rh' : 'ra')}${bar(k.def, 'lässt zu', k.def.xg.a, home ? 'ra' : 'rh')}</div>${note(esc(`Erwartete Tore pro Spiel. ${duelNote(k, avg)}`.trim()))}`);
}

// ---------- Wer fehlt? ----------
// Wer bis zum Spiel zurück sein sollte, fehlt nicht
export const missing = (t, utc) => t.out.map((p) => ({ p, i: injury(p) })).filter((x) => x.i && !(backOn(x.p, utc) <= Date.parse(utc))).sort((x, y) => y.p.min - x.p.min);
export function missText(h, a, utc) {
  const both = [h, a].flatMap((t) => missing(t, utc).map((x) => ({ ...x, share: t.games ? x.p.min / (t.games * 90) : 0 })));
  if (!both.length) return 'Beide Teams sind komplett';
  // Sichere Ausfälle vor fraglichen, sonst nach Einsatzzeit
  const SURE = { no: 1, md: 0.8, ok: 0.4 }, top = both.filter((x) => x.share >= 0.5).sort((x, y) => y.share * SURE[y.i.level] - x.share * SURE[x.i.level])[0];
  if (!top) return 'Kein Stammspieler fehlt';
  return `${spaced(top.p.n)} ${top.i.what === 'Gesperrt' ? 'ist gesperrt' : top.i.level === 'no' ? 'fällt aus' : Number(top.p.ch) && Number(top.p.ch) < 50 ? 'ist stark fraglich' : 'ist fraglich'}`;
}
function missCol(t, utc) {
  const list = missing(t, utc), k = list.length === 4 ? 4 : 3;
  const state = ({ p, i }) => (['Gesperrt', 'Nicht spielberechtigt'].includes(i.what) ? i.what.toLowerCase() : `${i.what === 'Fraglich' ? '' : `${i.what}, `}${i.level === 'no' ? 'fällt aus' : `fraglich, ${Number(p.ch) || parseInt(i.when, 10)}\u00a0%`}`);
  return `<div><h4>${crest(t.code)}${esc(short(t.n))}</h4>${list.length ? `<ul>${list.slice(0, k).map((x) => `<li class="${x.i.level}"><button type="button" data-act="pl-open" data-code="${Number(x.p.code)}"><b>${esc(spaced(x.p.n))}</b><small>${esc(state(x))}</small></button></li>`).join('')}</ul>${list.length > k ? `<p>und ${list.length - k} weitere</p>` : ''}` : '<p>Alle sind fit.</p>'}</div>`;
}

// ---------- Was sagt die Statistik? ----------
export function duelsText(h, a, d) {
  if (d.n === 1) return d.d ? 'Das letzte Duell endete unentschieden' : `${short(d.w ? h.n : a.n)} gewann das letzte Duell`;
  if (d.w === d.l) return d.w ? `Ausgeglichen: je ${count(d.w, 'Sieg', 'Siege')} in ${d.n} Duellen` : `${d.n === 2 ? 'Beide' : `Alle ${d.n}`} letzten Duelle endeten unentschieden`;
  const [t, w] = d.w > d.l ? [h, d.w] : [a, d.l];
  return w === d.n ? `${short(t.n)} gewann ${d.n === 2 ? 'beide' : `alle ${d.n}`} letzten Duelle` : `${short(t.n)} gewann ${w} der letzten ${d.n} Duelle`;
}
function duelsCard(h, a, d, kh, ka) {
  const part = (n, name, css) => (n ? `<span style="flex:${n};${css}"><b>${n}</b><small>${esc(name)}</small></span>` : '');
  const day = (x) => { const [y, m] = String(x).split('-'); return `${MON[Number(m) - 1] || ''} ${y}`; };
  return qa('Was sagt die Statistik?', duelsText(h, a, d), `<div class="pv-wdl">${part(d.w, d.w / d.n >= 0.3 ? short(h.n) : h.s, `background:${kh[0]};color:${kh[1]}`)}${part(d.d, 'Remis', 'background:var(--card-2)')}${part(d.l, d.l / d.n >= 0.3 ? short(a.n) : a.s, `background:${ka[0]};color:${ka[1]}`)}</div>
    <ul class="pv-last">${d.last.map((g) => `<li><small>${esc(day(g.d))}</small><span>${esc(short(g.h))} – ${esc(short(g.a))}</span><b>${esc(g.hs)}:${esc(g.as)}</b></li>`).join('')}</ul>`);
}

const when = new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
// m = Spiel, d = Antwort von ?fbpreview= (null = lädt), tab = 'report' (Vorschau) | 'lineup', bg = Kartenfarbe, logo = Wappen aus der Übersicht
export function previewHtml({ m, d, tab, bg, logo, lineup }) {
  const [kh, ka] = pair(deep(kitOfName(m.h)), deep(kitOfName(m.a))), ok = d?.available;
  const o = Object.fromEntries(when.formatToParts(new Date(m.utc)).map((x) => [x.type, x.value]));
  const side = (k, n, u, t) => `<button type="button" class="rp-side" style="background:${k[0]};color:${k[1]}" data-act="fb-team" data-team="${esc(n)}">${logo(u)}<b>${esc(n)}</b>${t?.rank ? `<small>${esc(t.rank)}. Platz</small>` : ''}</button>`;
  const round = m.round ? (/^\d+$/.test(m.round) ? `, ${m.round}. Spieltag` : `, ${m.round}`) : '';
  let body;
  if (tab === 'lineup') body = lineup;
  else if (!d) body = card('Vorschau', note('Lade …'));
  else if (!ok) body = card('Noch keine Vorschau', note('Form, Ausfälle und Duelle sind gerade nicht verfügbar. Bitte später nochmals versuchen.'));
  else {
    const { h, a, duels } = d;
    body = `<div class="rp-cols"><div>${h.form.length && a.form.length ? qa('Wer ist besser drauf?', formText(h, a), `${chips(h)}${chips(a)}`) : ''}${h.xg && a.xg ? duelCard(h, a, d.avg) : ''}</div>
      <div>${qa('Wer fehlt?', missText(h, a, m.utc), `<div class="pv-miss">${missCol(h, m.utc)}${missCol(a, m.utc)}</div>`)}${duels?.n ? duelsCard(h, a, duels, kh, ka) : ''}</div></div>
      <p class="rp-src">Quellen: Fantasy Premier League, football-data.co.uk. Ausfälle: Stand heute.</p>`;
  }
  return `<div class="rp-in" style="--rh:${barInk(kh, bg)};--ra:${barInk(ka, bg)}">${topBar(`Premier League${round}`)}
    <div class="rp-box pv-box">${side(kh, m.h, m.hl, ok && d.h)}<p class="pv-when"><b>${o.hour}:${o.minute}</b><span>${esc(String(o.weekday).replace('.', ''))}, ${Number(o.day)}. ${MON[Number(o.month) - 1]}</span></p>${side(ka, m.a, m.al, ok && d.a)}</div>
    ${tabBar([['report', 'Vorschau'], ['lineup', 'Aufstellung']], tab === 'lineup' ? tab : 'report')}
    <div class="rp-body" role="tabpanel">${body}</div></div>`;
}
