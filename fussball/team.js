// Teamseite (Premier League): Form, nächste Gegner mit Schwierigkeit, Ausfälle, beste Spieler, Tore gegen Chancen, alle Spiele, Kader.
// Daten: ?fbteam= (supabase/functions/fussball); Laden und Navigation in fussball.js
import { esc, card, note, crest, face, spaced, count, comma, dateOf, injury, chip, topBar, tabBar, teamKit } from './seiten.js';

const resOf = (g) => (g.us > g.them ? 'w' : g.us < g.them ? 'l' : 'd');
const HARD = (d) => (d <= 2 ? ['leicht', 'ok'] : d === 3 ? ['mittel', 'md'] : ['schwer', 'no']);
const playerBtn = (p, inner) => `<button type="button" class="rp-row" data-act="pl-open" data-code="${Number(p.code)}">${face(p.code, p.n)}${inner}</button>`;

export function luckText(name, x) {
  const f = x.gf - x.xf, a = x.ga - x.xa;
  const front = f <= -3 ? 'lässt vorne Tore liegen' : f >= 3 ? 'trifft öfter, als die Chancen erwarten lassen' : '';
  const back = a <= -3 ? 'hinten weniger kassiert als erwartet' : a >= 3 ? 'hinten mehr kassiert als erwartet' : '';
  if (front && back) return `${name} ${front} und hat ${back}.`;
  if (front) return `${name} ${front}. Die Gegentore passen zu den Chancen der Gegner.`;
  if (back) return `${name} hat ${back}. Die eigenen Tore passen zu den Chancen.`;
  return `Bei ${name} passen Tore und Chancen gut zusammen.`;
}
function overview(d, fixture) {
  const done = d.games.filter((g) => g.fin), next = d.games.filter((g) => g.us == null && g.utc).slice(0, 5), by = (x) => d.squad.find((p) => p.code === x?.code);
  const form = done.slice(-5).map((g) => fixture(g, `<b>${esc(g.us)}:${esc(g.them)}</b><small>${esc(g.os)}</small>`, `rp-f ${resOf(g)}`, `${{ w: 'Sieg', l: 'Niederlage', d: 'Unentschieden' }[resOf(g)]} ${esc(g.us)}:${esc(g.them)} ${g.home ? 'gegen' : 'bei'} ${esc(g.o)}`)).join('');
  const opp = next.map((g) => { const [t, c] = HARD(g.d); return `<li><button type="button" class="rp-row" data-act="fb-team" data-team="${esc(g.o)}">${crest(g.oc)}<span class="rp-who"><b>${esc(g.o)}</b><small>${g.home ? 'zu Hause' : 'auswärts'}, ${dateOf(g.utc)}</small></span><em class="rp-chip ${c}">${t}</em></button></li>`; }).join('');
  // Hier nur die wichtigsten; alle stehen im Reiter «Ausfälle»
  const out = outOf(d), hurt = out.slice(0, out.length === 5 ? 5 : 4).map(({ p, i }) => `<li><button type="button" class="rp-hurt" data-act="pl-open" data-code="${Number(p.code)}"><b>${esc(spaced(p.n))}</b><span>${esc(i.what)}</span>${chip(i)}</button></li>`).join('');
  const nth = (r) => (r <= 20 ? `, ${r}. der Liga` : '');
  const best = [['g', (p, x) => `Tore${nth(x.rank)}, erwartet ${comma(p.xg, 1)}`], ['a', (p, x) => `Vorlagen${nth(x.rank)}`], ['form', () => 'Form der letzten Wochen']].map(([k, text]) => { const x = d.top?.[k], p = by(x); return p ? `<li>${playerBtn(p, `<span class="rp-who"><b>${esc(spaced(p.n))}</b><small>${text(p, x)}</small></span><em>${String(x.v).replace('.', ',')}</em>`)}</li>` : ''; }).join('');
  const x = d.xg, max = x ? Math.max(x.gf, x.ga, x.xf, x.xa, 1) : 1;
  const pair = (n, g, e) => `<div class="rp-duo"><p>${n}</p><div><i style="width:${(g / max * 62).toFixed(1)}%"></i><b>${count(g, 'Tor', 'Tore')}</b></div><div class="x"><i style="width:${(e / max * 62).toFixed(1)}%"></i><b>${comma(e, 1)} erwartet</b></div></div>`;
  return `<div class="rp-cols"><div>${form ? card('Form', `<div class="rp-form">${form}</div>`, done.length > 1 ? 'neustes Spiel rechts' : '') : ''}${opp ? card('Nächste Gegner', `<ul class="rp-list">${opp}</ul>`, 'mit Schwierigkeit') : ''}
    ${x ? card('Glück oder Pech?', `${pair('Geschossen', x.gf, x.xf)}${pair('Kassiert', x.ga, x.xa)}${note(esc(luckText(d.n, x)))}`, count(x.n, 'Spiel', 'Spiele')) : ''}</div>
    <div>${card('Ausfälle und Fragezeichen', hurt ? `<ul class="rp-list">${hurt}</ul>${out.length > 5 ? `<button type="button" class="rp-more" data-act="rep-tab" data-tab="out">Alle ${out.length} Ausfälle</button>` : ''}` : note('Zurzeit sind alle fit.'))}${best ? card('Beste Spieler', `<ul class="rp-best">${best}</ul>`) : ''}</div></div>`;
}
// Verletzt, gesperrt oder fraglich; wer am meisten gespielt hat, zuerst
const outOf = (d) => d.squad.map((p) => ({ p, i: injury(p) })).filter((x) => x.i).sort((a, b) => b.p.min - a.p.min);
function outTab(d) {
  const all = outOf(d), full = Math.max(1, d.games.filter((g) => g.fin).length) * 90;
  if (!all.length) return card('Ausfälle', note('Zurzeit sind alle fit.'));
  const since = (p) => (p.na ? `, seit ${dateOf(`${p.na}T12:00:00Z`)}` : '');
  const list = all.filter((x) => x.p.min > 0), none = all.filter((x) => !x.p.min);
  const row = ({ p, i }) => { const share = Math.min(100, Math.round(p.min / full * 100));
    return `<li>${playerBtn(p, `<span class="rp-who"><b>${esc(spaced(p.n))}</b><small>${esc(i.what)}${since(p)}</small><span class="rp-share" role="img" aria-label="${share} % der Spielzeit dieser Saison"><i style="width:${share}%"></i></span></span>${chip(i)}`)}</li>`; };
  return `<div class="rp-cols"><div>${list.length ? card('Verletzt, gesperrt oder fraglich', `<ul class="rp-list">${list.map(row).join('')}</ul>${note('Prozent: Chance auf einen Einsatz im nächsten Spiel. Der Balken zeigt, wie viel jemand diese Saison auf dem Platz stand.')}`, count(list.length, 'Spieler', 'Spieler')) : ''}</div>
    <div>${none.length ? card('Diese Saison noch ohne Einsatz', `<ul class="rp-list">${none.map(({ p, i }) => `<li><button type="button" class="rp-hurt" data-act="pl-open" data-code="${Number(p.code)}"><b>${esc(spaced(p.n))}</b><span>${esc(i.what)}</span>${chip(i)}</button></li>`).join('')}</ul>`) : ''}</div></div>`;
}
function gamesTab(d, fixture) {
  const row = (g) => fixture(g, `<span class="dt">${dateOf(g.utc)}</span>${crest(g.oc)}<span class="rp-who"><b>${esc(g.o)}</b><small>${g.home ? 'zu Hause' : 'auswärts'}</small></span>${g.us != null ? `<em class="rp-res ${g.fin ? resOf(g) : ''}">${esc(g.us)}:${esc(g.them)}</em>` : `<em class="rp-chip ${HARD(g.d)[1]}">${HARD(g.d)[0]}</em>`}`, 'rp-game');
  const next = d.games.filter((g) => g.us == null), done = d.games.filter((g) => g.us != null).reverse();
  return `<div class="rp-cols"><div>${done.length ? card('Gespielt', done.map(row).join(''), 'neustes zuerst') : ''}</div><div>${next.length ? card('Kommende Spiele', next.map(row).join('')) : ''}</div></div>`;
}
function squadTab(d) {
  const groups = [[1, 'Tor'], [2, 'Verteidigung'], [3, 'Mittelfeld'], [4, 'Sturm']].map(([pos, name]) => {
    const list = d.squad.filter((p) => p.pos === pos && (p.min > 0 || injury(p))).sort((a, b) => b.min - a.min);
    return list.length ? card(name, `<ul class="rp-list">${list.map((p) => { const i = injury(p);
      const facts = [pos === 1 && p.cs ? `${p.cs}-mal ohne Gegentor` : '', p.g ? count(p.g, 'Tor', 'Tore') : '', p.a ? count(p.a, 'Vorlage', 'Vorlagen') : '', `${p.min} Min.`].filter(Boolean).join(', ');
      return `<li>${playerBtn(p, `<span class="rp-who"><b>${esc(spaced(p.n))}</b><small>${facts}</small></span>${i ? chip(i) : ''}`)}</li>`; }).join('')}</ul>`) : '';
  });
  return `<div class="rp-cols"><div>${groups[0]}${groups[1]}</div><div>${groups[2]}${groups[3]}</div></div>`;
}
// fixture(Spiel, Inhalt, Klasse, Beschriftung) baut eine Zeile, die den Spielbericht öffnet, wenn das Spiel in der Übersicht ist
export function teamHtml({ name, d, tab, fixture }) {
  const [bg, fg] = teamKit(d?.n || name);
  const head = `<div class="rp-head" style="background:${bg};color:${fg}">${crest(d?.code)}<div><h3>${esc(d?.n || name)}</h3><p>${d?.rank ? `${esc(d.rank)}. Platz, ${count(d.pts, 'Punkt', 'Punkte')}` : 'Premier League'}</p></div></div>`;
  const body = !d ? card('Übersicht', note('Lade …')) : !d.available ? card('Keine Daten', note('Die Teamseite ist gerade nicht verfügbar. Bitte später nochmals versuchen.'))
    : tab === 'out' ? outTab(d) : tab === 'games' ? gamesTab(d, fixture) : tab === 'squad' ? squadTab(d) : overview(d, fixture);
  return `<div class="rp-in">${topBar('Premier League')}${head}${d && !d.available ? '' : tabBar([['main', 'Übersicht'], ['out', 'Ausfälle'], ['games', 'Spiele'], ['squad', 'Kader']], tab)}<div class="rp-body" role="tabpanel">${body}</div></div>`;
}
