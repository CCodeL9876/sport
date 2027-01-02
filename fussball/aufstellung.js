// Aufstellung eines Spiels: ein Team auf einmal auf dem Platz (spielt nach oben), darunter Bank und Trainer, oben der Wechsel zwischen den
// Teams. Premier League mit Fotos, Einsatzminuten, Toren, Vorlagen und Karten; andere Ligen mit der Rückennummer anstelle des Fotos.
// Hier steht nur die Darstellung, Laden und Klicks liegen in fussball.js. Stile: .lu-* in fussball.css
import { esc, photoUrl, teamKit, count } from './seiten.js';

const LINES = ['TW', 'V', 'M', 'ST'];
const surname = (n) => { const w = String(n || '').trim().split(/\s+/); return w.length > 1 ? w.slice(1).join(' ') : w[0] || ''; };
// Startelf in Reihen [Tor, Abwehr, …]: nach der Formation («4-2-3-1»), sonst nach Positionen; null = nur als Liste möglich
export function rowsOf(t) {
  const n = String(t.formation || '').split('-').map(Number), all = t.start || [];
  if (n.length >= 2 && n.every((x) => x > 0) && n.reduce((a, b) => a + b, 1) === all.length) {
    let i = 1; return [[all[0]], ...n.map((k) => all.slice(i, (i += k)))];
  }
  const by = LINES.map((k) => all.filter((p) => p.pos === k));
  if (by[0].length !== 1 || by.flat().length !== all.length || all.length <= 6) return null;
  // Mehr als fünf in einer Reihe (FPL führt auch Flügelspieler als Mittelfeld): auf zwei Reihen verteilen
  return by.filter((l) => l.length).flatMap((l) => (l.length > 5 ? [l.slice(0, l.length >> 1), l.slice(l.length >> 1)] : [l]));
}
const marks = (p) => `${'<i class="g">T</i>'.repeat(Math.min(p.g, 4))}${'<i class="a">V</i>'.repeat(Math.min(p.a, 4))}${p.y ? '<i class="y"></i>' : ''}${p.r ? '<i class="r"></i>' : ''}`;
const say = (p) => [p.n, p.land, p.no ? `Nummer ${p.no}` : '', p.g ? count(p.g, 'Tor', 'Tore') : '', p.a ? count(p.a, 'Vorlage', 'Vorlagen') : '', p.y ? 'Gelb' : '', p.r ? 'Rot' : ''].filter(Boolean).join(', ');
const img = (p) => (p.code ? `<img class="ph" src="${photoUrl(p.code)}" alt="" loading="lazy">` : '');
const tag = (p, cls, inner) => (p.id || p.code ? `<button type="button" class="${cls}" data-act="fb-player" data-pid="${esc(p.id || '')}" data-code="${esc(p.code || '')}" aria-label="Profil ${esc(say(p))}">${inner}</button>` : `<div class="${cls}">${inner}</div>`);
const pic = (p) => `<span class="pic${p.code ? ' photo' : ''}">${img(p)}<b>${esc(p.no)}</b></span>`;
const spot = (p) => tag(p, 'lu-p', `${pic(p)}<span class="ev">${marks(p)}</span><span class="nm">${p.flag}${esc(surname(p.n))}</span>`);
const line = (p) => tag(p, `lu-b${p.off ? ' off' : ''}`, `${pic(p)}<span class="who"><b>${esc(p.n)}</b><small>${p.flag} ${[p.no ? `Nr. ${esc(p.no)}` : '', p.min ? `${esc(p.min)} Min. gespielt` : ''].filter(Boolean).join(', ')}</small></span><span class="ev">${marks(p)}</span>`);

// d = Aufstellung, side = 'h' | 'a' (gewähltes Team), men = alle Eingesetzten aus dem Bericht (Premier League) oder leer,
// goals(Seite 1|2, id, Name) = Tore nach Torliste, logo = Wappen, nat(Landeskürzel) = { name, em } oder null
export function lineupView({ m, d, side, men, goals, logo, nat }) {
  const stats = new Map((men || []).map((x) => [x.code, x]));
  const dress = (s) => (p) => {
    const x = stats.get(p.code), land = nat(p.cc);
    return { ...p, land: land?.name || '', flag: land ? `<span class="fl" aria-hidden="true">${land.em}</span>` : '', g: x ? x.g : goals(s, p.id, p.n), a: x?.a || 0, y: x?.y || 0, r: x?.r || 0, min: x?.min || 0 };
  };
  const pane = (t, k) => {
    const [bg, fg] = teamKit(k === 'h' ? m.h : m.a), all = (t.start || []).map(dress(k === 'h' ? 1 : 2)), rows = rowsOf({ ...t, start: all });
    const bench = (t.bench || []).map((n, i) => ({ n, no: t.benchNo?.[i] ?? '', id: t.benchIds?.[i], cc: t.benchCc?.[i], code: t.benchCode?.[i] })).map(dress(k === 'h' ? 1 : 2));
    const known = stats.size && m.st !== 'pre', on = known ? bench.filter((p) => p.min).sort((a, b) => b.min - a.min) : [], rest = bench.filter((p) => !on.includes(p));
    const box = (title, list, off) => (list.length ? `<section class="lu-c"><h4>${title}</h4>${list.map((p) => line({ ...p, off })).join('')}</section>` : '');
    const field = rows ? `<div class="lu-pit" style="--lk:${bg};--lt:${fg}"><svg viewBox="0 0 351 470" preserveAspectRatio="none" aria-hidden="true"><path d="M70 470V390H281V470M125 470V436H226V470M126 0A50 50 0 0 0 226 0"/></svg>
        ${[...rows].reverse().map((l) => `<div class="lu-l${l.length > 4 ? ' five' : ''}">${[...l].reverse().map(spot).join('')}</div>`).join('')}</div>` : box('Startelf', all);
    return `<div class="lu-t" data-side="${k}"${k === side ? '' : ' hidden'}>${field}${t.formation ? `<p class="lu-f">Formation ${esc(t.formation)}</p>` : ''}
      <div class="lu-g">${box('Eingewechselt', on)}${box(on.length ? (m.st === 'ft' ? 'Nicht eingesetzt' : 'Auf der Bank') : 'Ersatzbank', rest, on.length > 0 && m.st === 'ft')}
      ${t.coach ? `<section class="lu-c"><h4>Trainer</h4><p>${esc(t.coach)}</p></section>` : ''}</div></div>`;
  };
  const btn = (k, name, u) => `<button type="button" data-act="fb-lu-side" data-id="${esc(m.id)}" data-side="${k}" aria-pressed="${k === side}">${logo(u)}<span>${esc(name)}</span></button>`;
  return `<div class="lu"><div class="fb-seg lu-seg" role="group" aria-label="Team wählen">${btn('h', m.h, m.hl)}${btn('a', m.a, m.al)}</div>${pane(d.home, 'h')}${pane(d.away, 'a')}</div>`;
}
