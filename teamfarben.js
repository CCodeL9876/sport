// Vereinsfarben für die Trikot-Ansicht [Fläche, Schrift]. EuroLeague nach Kürzel (aus den Wappen), Fussball und Schweizer Basketball
// nach Namen. Sie stehen immer als CSS-Variablen im Markup (--ka Fläche, --kb Schrift, --kl Balken/Linie); sichtbar werden sie nur
// mit data-look="trikot" auf <html> (trikot.css, meinsport.css). Teams ohne Eintrag bekommen ein neutrales Dunkelgrau.
const W = '#ffffff', S = '#111111', NEUTRAL = ['#333333', W];
export const KIT = { BAR: ['#a50044', W], PAR: ['#111111', W], OLY: ['#d20319', W], PAM: ['#ec6b23', S], BES: ['#111111', W],
  VIR: ['#111111', W], DUB: ['#775637', W], ASV: ['#1b1b1b', W], PRS: ['#111111', W], MUN: ['#dc0a35', W],
  PAN: ['#01693d', W], MAD: [W, '#0153a0'], TEL: ['#f7d417', '#1d3676'], BAS: ['#082240', W], RED: ['#d8000f', W],
  MIL: ['#ab1c2e', W], IST: ['#092c74', W], HTA: ['#d71921', W], ZAL: ['#00753a', W], ULK: ['#14284b', '#fff200'] };
// Schlüssel = Anfang eines Wortes im Namen ohne Akzente; der längste passende gilt («gc zurich» vor «zurich», «rangers» trifft «angers» nicht)
const NAMES = {
  // Premier League
  bournemouth: ['#b50e12', W], arsenal: ['#db0007', W], 'aston villa': ['#670e36', W], brentford: ['#d20000', W], brighton: ['#0057b8', W], chelsea: ['#034694', W],
  coventry: ['#59b4e8', S], 'crystal palace': ['#1b458f', W], everton: ['#003399', W], fulham: ['#1c1c1c', W], 'hull city': ['#f5a12d', S], ipswich: ['#0044a0', W],
  'leeds united': ['#1d428a', '#ffe100'], liverpool: ['#c8102e', W], 'manchester city': ['#6cabdd', S], 'manchester united': ['#da291c', W], newcastle: ['#241f20', W],
  nottingham: ['#dd0000', W], sunderland: ['#d6142a', W], tottenham: ['#132257', W],
  // Championship
  birmingham: ['#0000c8', W], blackburn: ['#0a5eb0', W], bolton: ['#263c7e', W], 'bristol city': ['#d5000f', W], burnley: ['#6c1d45', '#99d6ea'], cardiff: ['#0070b5', W],
  charlton: ['#d4021d', W], derby: ['#1c1c1c', W], lincoln: ['#d30a11', W], middlesbrough: ['#d71921', W], millwall: ['#001d5e', W], norwich: ['#fff200', '#00603a'],
  portsmouth: ['#001489', W], preston: ['#1d2b5c', W], 'queens park': ['#005cab', W], 'sheffield united': ['#d3171e', W], 'sheffield wednesday': ['#0066b3', W], southampton: ['#d71920', W],
  stoke: ['#d7172f', W], swansea: ['#1c1c1c', W], watford: ['#fbee23', S], 'west bromwich': ['#122f67', W], 'west ham': ['#7a263a', W], wolverhampton: ['#fdb913', S], wrexham: ['#c8102e', W], leicester: ['#003090', W],
  // Bundesliga und 2. Bundesliga
  'union berlin': ['#d4011d', W], '1 fc union': ['#d4011d', W], leverkusen: ['#d3101a', W], 'bayer leverkusen': ['#d3101a', W], bayern: ['#dc052d', W], 'borussia dortmund': ['#fde100', S], dortmund: ['#fde100', S],
  'borussia monchengladbach': ['#1b1b1b', '#3ddc84'], monchengladbach: ['#1b1b1b', '#3ddc84'], 'eintracht frankfurt': ['#d1070f', W], augsburg: ['#ba3733', W], cologne: ['#d8030f', W], koln: ['#d8030f', W],
  hamburger: ['#0a3f86', W], mainz: ['#c3141e', W], 'rb leipzig': ['#dd0741', W], freiburg: ['#c4000f', W], paderborn: ['#005ea8', W], elversberg: ['#1a1a1a', W], schalke: ['#004d9d', W],
  hoffenheim: ['#1961b5', W], stuttgart: ['#d5001c', W], 'werder bremen': ['#1d7a4c', W], bielefeld: ['#004e95', W], bochum: ['#005ca9', W], braunschweig: ['#fce300', '#1d3676'], cottbus: ['#d00b16', W],
  darmstadt: ['#004e9e', W], dresden: ['#fdd100', S], furth: ['#007a33', W], hannover: ['#1b1b1b', W], heidenheim: ['#c8102e', W], hertha: ['#005ca9', W], kaiserslautern: ['#b3001b', W],
  karlsruhe: ['#0067b1', W], kiel: ['#0065a4', W], magdeburg: ['#0063a8', W], nurnberg: ['#8b1a2b', W], osnabruck: ['#6b2c86', W], 'st pauli': ['#5b3a21', W], wolfsburg: ['#00713a', W], dusseldorf: ['#d4000f', W],
  // La Liga
  alaves: ['#0761af', W], athletic: ['#d3111b', W], atletico: ['#c8202b', W], barcelona: ['#a50044', W], celta: ['#8ac3ee', S], elche: ['#00713a', W], espanyol: ['#0070b8', W], getafe: ['#004fa3', W],
  girona: ['#cd2534', W], levante: ['#a01336', W], malaga: ['#0066b3', W], osasuna: ['#b5121b', W], deportivo: ['#0a5cab', W], 'rayo vallecano': ['#d3121a', W], 'real betis': ['#007a4d', W], 'real madrid': ['#3d2b8f', W],
  'real racing': ['#00713a', W], racing: ['#00713a', W], 'real sociedad': ['#0067b1', W], sevilla: ['#d4000f', W], valencia: ['#1c1c1c', W], villarreal: ['#ffe667', '#00417e'],
  // Serie A
  'ac milan': ['#c8000f', W], 'as roma': ['#8e1f2f', '#f7ba2c'], roma: ['#8e1f2f', '#f7ba2c'], atalanta: ['#1e4f9a', W], bologna: ['#1a2f48', W], cagliari: ['#a4122a', W], como: ['#1a4fa3', W], fiorentina: ['#4d2a85', W],
  frosinone: ['#fbe216', '#00417e'], genoa: ['#a6192e', W], inter: ['#0a3fa0', W], juventus: ['#111111', W], lazio: ['#87d8f7', S], lecce: ['#c0000e', '#ffee3a'], monza: ['#d5001c', W], napoli: ['#0072b0', W],
  parma: ['#1b1b1b', '#ffd200'], sassuolo: ['#007a3d', W], torino: ['#8a1e03', W], udinese: ['#1b1b1b', W], venezia: ['#1b1b1b', '#ff9a4d'],
  // Ligue 1
  auxerre: ['#00528f', W], monaco: ['#d8000f', W], angers: ['#1b1b1b', W], brest: ['#d4000f', W], 'le havre': ['#0b2b55', '#8ecbf2'], 'le mans': ['#b80e29', '#ffee3a'], lens: ['#c0000e', '#ffee3a'], lille: ['#d3101a', W], lorient: ['#f58113', S],
  lyon: ['#14387f', W], lyonnais: ['#14387f', W], marseille: ['#0072a8', W], nice: ['#1b1b1b', '#ff5a5a'], nantes: ['#fcd405', '#00613a'], 'paris fc': ['#0b2340', W], 'paris saint germain': ['#004170', W], psg: ['#004170', W], rennais: ['#d3000f', W], rennes: ['#d3000f', W],
  strasbourg: ['#0074bc', W], toulouse: ['#4a2a7b', W], troyes: ['#0067a8', W],
  // Champions League, übrige Ligen
  ajax: ['#d2122e', W], psv: ['#d8000f', W], feyenoord: ['#d3000f', W], benfica: ['#d3000f', W], porto: ['#00428c', W], sporting: ['#00713f', W], 'club brugge': ['#0067b1', W], anderlecht: ['#4f2683', W], celtic: ['#00713a', W], rangers: ['#1b458f', W],
  galatasaray: ['#a90432', '#fdb912'], fenerbahce: ['#14284b', '#fff200'], besiktas: ['#111111', W], olympiacos: ['#d20319', W], olympiakos: ['#d20319', W], panathinaikos: ['#01693d', W], shakhtar: ['#f58220', S], salzburg: ['#d3000f', W], slavia: ['#d3000f', W], 'sparta prag': ['#98132f', W], copenhagen: ['#1a4f9c', W], kopenhagen: ['#1a4f9c', W], bodo: ['#ffe600', S],
  // Schweiz
  switzerland: ['#d3000f', W], schweiz: ['#d3000f', W],
  basel: ['#c8102e', W], lugano: ['#1b1b1b', W], luzern: ['#1e4e9c', W], sion: ['#d3000f', W], 'st gallen': ['#00703a', W], thun: ['#d3000f', W], vaduz: ['#d3101a', W], zurich: ['#0068ad', W], 'gc zurich': ['#0d3f8f', W], grasshopper: ['#0d3f8f', W],
  lausanne: ['#0058a6', W], 'lausanne ouchy': ['#1b3f8b', W], servette: ['#8b1e3f', W], 'young boys': ['#ffd500', S], aarau: ['#1b1b1b', W], rapperswil: ['#a3123a', W], 'fc wil': ['#1b1b1b', W], winterthur: ['#d3000f', W], kriens: ['#00713a', W],
  arlesheim: ['#1d3f8f', W], starwings: ['#1f3c88', '#ffe21f'], massagno: ['#3f7d1f', W], 'pully lausanne': ['#b3141b', W], 'lions de geneve': ['#b5121b', W], nyon: ['#d14410', W], fribourg: ['#0a4a94', W], neuchatel: ['#262a56', W], monthey: ['#00703c', '#ffe21f'],
  nyonnais: ['#d6b500', S], xamax: ['#d3000f', W], yverdon: ['#00713a', W], carouge: ['#1d4f91', W],
};
const KEYS = Object.keys(NAMES).sort((a, b) => b.length - a.length);
const found = new Map();
export const plainName = (n) => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const kitOf = (c) => KIT[c] || NEUTRAL;
export function kitOfName(n) {
  if (!found.has(n)) { const s = ` ${plainName(n)}`, k = KEYS.find((x) => s.includes(` ${x}`)); found.set(n, k ? NAMES[k] : NEUTRAL); }
  return found.get(n);
}
// Dunkle Schrift auf heller Farbe: Verläufe dürfen nach unten nur wenig dunkler werden (--kd)
export const kitCss = ([a, b, l]) => `--ka:${a};--kb:${b};${lum(b) < lum(a) ? '--kd:8%;' : ''}--kl:${l || (a === W ? b : a)}`;
// Spielen zwei ähnliche Farben gegeneinander, trägt der Gast das Auswärtstrikot (Weiss mit Vereinsfarbe); seine Balken sind dann grau
const dist = (a, b) => Math.hypot(...[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));
export function pair(h, a) {
  if (h === NEUTRAL && a === NEUTRAL) return [h, ['#5a5a5a', W]];
  // helle Vereinsfarben wären auf Weiss nicht lesbar: dann dunkle Schrift
  return [h, dist(h[0], a[0]) < 60 ? [W, a[0] === W ? a[1] : lum(a[0]) > 0.18 ? S : a[0], '#8a8a8a'] : a];
}
const lum = (c) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// Vereinsfarbe als Balken oder Fläche auf einer Karte (bg): so weit aufhellen oder abdunkeln, bis sie sich abhebt (Kontrast 3:1)
export function readable(c, bg) {
  // Nur die Helligkeit (HSL) ändern, damit die Farbe kräftig bleibt
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l0 = (max + min) / 2;
  const s = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0, h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const hex = (l) => `#${[0, 8, 4].map((n) => { const k = (n + h * 2) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('')}`;
  const B = lum(bg), up = B < 0.3, ok = (x) => { const L = lum(x); return (Math.max(L, B) + 0.05) / (Math.min(L, B) + 0.05) >= 3; };
  if (ok(c)) return c;
  for (let l = l0; l >= 0 && l <= 1; l += up ? 0.03 : -0.03) if (ok(hex(l))) return hex(l);
  return up ? W : S;
}
// Weiss mischt sich mit kräftigen Farben unsauber: dort nur ein kurzer Übergang (--ma/--mb)
export const cutOf = (h, a) => (h[0] === W || a[0] === W ? ';--ma:45%;--mb:55%' : '');
// Hintergrund eines Spiel-, Team- oder Spielerfensters in den Farben der Mannschaft (style.css .tint). Bei Weiss zählt die zweite Farbe
export function tint(el, h, a = h) {
  el.classList.add('tint');
  [h, a].forEach((k, i) => el.style.setProperty(`--t${i + 1}`, k[0] === W ? k[1] : k[0]));
}
// Farbe des Hauptteams für Kopf und Leiste, Ton des hellen Hintergrunds (--mt); theme-boot.js setzt sie beim nächsten Öffnen schon vor dem
// Zeichnen. Liefert, ob sich etwas geändert hat
export function setMainKit(code) {
  const [a, b] = code ? kitOf(code) : ['#121212', W], st = document.documentElement.style;
  st.setProperty('--mt', !code ? W : a === W ? b : a);
  st.setProperty('--mn', a === W ? b : a); // Streifen unter der Uhr des iPhones (weisse Schrift): nie weiss
  if (st.getPropertyValue('--mc') === a && st.getPropertyValue('--mx') === b) return false;
  st.setProperty('--mc', a); st.setProperty('--mx', b);
  try { localStorage.setItem('el-main-kit', `${a},${b}`); } catch { /* privates Fenster */ }
  return true;
}
