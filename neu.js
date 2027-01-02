// «Neu in der App»: nach einem Update mit sichtbaren Neuerungen einmal pro Gerät als Liste von unten, in allen Bereichen (gate.js lädt
// dieses Modul). Unter «Ich» öffnet «Was ist neu» (data-act="neu-open") alle Einträge.
// Neues Update: Einträge oben in ITEMS mit der nächsten Nummer n ergänzen; das Fenster zeigt alles, was neuer ist als der letzte Stand.
// Texte und Bilder stehen fest in dieser Datei, es kommen keine Daten von aussen ins HTML.
const KEY = 'el-neu', ROOT = new URL('./', import.meta.url).href;
const PIC = {
d: '<rect width="160" height="110" fill="#1b7145"/><g fill="#fff"><rect x="52" y="14" width="56" height="82" rx="10"/><path d="M0 22h30a10 10 0 0 1 10 10v46a10 10 0 0 1-10 10H0zM160 22h-30a10 10 0 0 0-10 10v46a10 10 0 0 0 10 10h30z" opacity=".3"/></g><path d="M92 55H68m9-10L67 55l10 10" fill="none" stroke="#1b7145" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
w: '<rect width="160" height="110" fill="#203b2d"/><g fill="#2d503d"><rect x="83" y="12" width="63" height="40" rx="9"/><rect x="14" y="58" width="63" height="40" rx="9"/><rect x="83" y="58" width="63" height="40" rx="9"/></g><rect x="14" y="12" width="63" height="40" rx="9" fill="#c8102e"/>' + [[14, 12], [83, 12], [14, 58], [83, 58]].map(([x, y]) => `<g fill="#fff"><circle cx="${x + 12}" cy="${y + 13}" r="5"/><circle cx="${x + 12}" cy="${y + 27}" r="5"/><rect x="${x + 21}" y="${y + 11}" width="24" height="5" rx="2"/><rect x="${x + 21}" y="${y + 25}" width="20" height="5" rx="2"/><rect x="${x + 51}" y="${y + 9}" width="5" height="9" rx="2"/><rect x="${x + 51}" y="${y + 23}" width="5" height="9" rx="2"/></g>`).join(''),
y: `<rect width="160" height="110" fill="#1B1722"/><image href="${ROOT}icon.svg" x="40" y="15" width="80" height="80"/>`,
o: '<rect width="160" height="110" fill="#1b7145"/><path d="M44 16l9 19 21 3-15 14 4 21-19-10-19 10 4-21-15-14 21-3z" fill="#fff"/><g fill="#fff"><rect x="86" y="24" width="60" height="18" rx="7"/><rect x="86" y="48" width="60" height="18" rx="7"/><rect x="14" y="84" width="132" height="14" rx="7" opacity=".3"/></g><circle cx="96" cy="33" r="5" fill="#c8102e"/><circle cx="96" cy="57" r="5" fill="#1d3f8f"/><g fill="#1b7145"><rect x="106" y="30" width="32" height="6" rx="3"/><rect x="106" y="54" width="26" height="6" rx="3"/></g>',
h: '<rect width="160" height="110" fill="#264534"/><path d="M24 10h56v28H24a10 10 0 0 1-10-10v-8a10 10 0 0 1 10-10z" fill="#c8102e"/><path d="M80 10h56a10 10 0 0 1 10 10v8a10 10 0 0 1-10 10H80z" fill="#59b3e8"/><circle cx="38" cy="24" r="8" fill="#fff"/><circle cx="122" cy="24" r="8" fill="#fff"/><rect x="62" y="15" width="36" height="18" rx="6" fill="#101128"/><path d="M14 54a10 10 0 0 1 10-10h112a10 10 0 0 1 10 10v8H14z" fill="#6b3c95"/><rect x="24" y="50" width="48" height="6" rx="3" fill="#fff"/><path d="M14 62h132v32a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8z" fill="#fff"/><g fill="#264534"><rect x="24" y="70" width="60" height="6" rx="3"/><rect x="24" y="86" width="74" height="6" rx="3"/></g>',
q: '<rect width="160" height="110" fill="#1b7145"/><g fill="#fff"><rect x="14" y="12" width="28" height="26" rx="8" opacity=".3"/><rect x="48" y="12" width="28" height="26" rx="8"/><rect x="82" y="12" width="28" height="26" rx="8" opacity=".3"/><rect x="116" y="12" width="28" height="26" rx="8" opacity=".3"/><rect x="14" y="48" width="132" height="54" rx="10"/></g><path d="M14 58a10 10 0 0 1 10-10h112a10 10 0 0 1 10 10v16H14z" fill="#c8102e"/><circle cx="62" cy="24" r="7" fill="#c8102e"/><rect x="52" y="34" width="20" height="4" fill="#c8102e"/><circle cx="31" cy="61" r="8" fill="#fff"/><rect x="46" y="57" width="48" height="8" rx="4" fill="#fff"/><g fill="#1b7145"><rect x="24" y="83" width="32" height="10" rx="4"/><rect x="64" y="83" width="32" height="10" rx="4"/><rect x="104" y="83" width="32" height="10" rx="4"/></g>',
a: '<rect width="160" height="110" fill="#b3122a"/><path d="M36 110V84h88v26M58 0a22 22 0 0 0 44 0" fill="none" stroke="#fff" stroke-width="2" opacity=".45"/>' + [[80, 26], [30, 54], [80, 54], [130, 54], [80, 86]].map(([x, y]) => `<circle cx="${x}" cy="${y - 8}" r="7" fill="#fff"/><path d="M${x - 14} ${y + 14}q0-13 14-13t14 13z" fill="#fff"/>`).join('') + '<circle cx="148" cy="40" r="8" fill="#101128"/><text x="148" y="44" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">T</text>',
k: '<rect width="160" height="110" fill="#1f4a63"/><path d="M28 28v54" stroke="#fff" stroke-width="3" opacity=".4"/><g fill="#fff"><circle cx="28" cy="26" r="13"/><circle cx="28" cy="82" r="13"/><rect x="52" y="14" width="46" height="7" rx="3"/><rect x="52" y="70" width="62" height="7" rx="3"/></g><g fill="#72d0f5"><rect x="52" y="27" width="40" height="8" rx="4"/><rect x="52" y="83" width="92" height="8" rx="4"/></g>',
i: '<rect width="160" height="110" fill="#33407f"/><g fill="#fff" opacity=".2"><rect x="14" y="12" width="132" height="24" rx="8"/><rect x="14" y="43" width="132" height="24" rx="8"/><rect x="14" y="74" width="132" height="24" rx="8"/></g><g fill="#fff"><rect x="24" y="21" width="44" height="6" rx="3"/><rect x="24" y="52" width="56" height="6" rx="3"/><rect x="24" y="83" width="36" height="6" rx="3"/></g><g fill="#5bd08a"><rect x="110" y="17" width="28" height="15" rx="7"/><rect x="110" y="79" width="28" height="15" rx="7"/></g><rect x="110" y="48" width="28" height="15" rx="7" fill="#fff" opacity=".4"/><g fill="#fff"><circle cx="130" cy="24.500" r="5.500"/><circle cx="118" cy="55.500" r="5.500"/><circle cx="130" cy="86.500" r="5.500"/></g>',
v:'<rect width="160" height="110" fill="#c8102e"/><path d="M80 0h80v110H80z" fill="#59b3e8"/><circle cx="38" cy="46" r="18" fill="#fff"/><path d="M38 34l10 4v9q0 8-10 12-10-4-10-12v-9z" fill="#c8102e"/><circle cx="122" cy="46" r="18" fill="#fff"/><path d="M122 34l10 4v9q0 8-10 12-10-4-10-12v-9z" fill="#2b7fb8"/><rect x="55" y="33" width="50" height="27" rx="9" fill="#101128"/><text x="80" y="51" font-size="14" font-weight="700" fill="#fff" text-anchor="middle">16:00</text><g fill="#fff"><rect x="18" y="80" width="10" height="12" rx="3"/><rect x="31" y="80" width="10" height="12" rx="3" opacity=".5"/><rect x="44" y="80" width="10" height="12" rx="3"/><rect x="106" y="80" width="10" height="12" rx="3" opacity=".5"/><rect x="119" y="80" width="10" height="12" rx="3" opacity=".5"/><rect x="132" y="80" width="10" height="12" rx="3"/></g>',
c:'<rect width="160" height="110" fill="#203b2d"/><g fill="none" stroke="#a7c4b1" stroke-width="2" opacity=".5"><path d="M46 20C80 20 80 20 114 20M46 55C80 55 80 73 114 73"/></g><path d="M46 90C80 90 80 38 114 38" fill="none" stroke="#72aef5" stroke-width="5"/><path d="M46 38C80 38 80 90 114 90" fill="none" stroke="#e5ac33" stroke-width="5"/><g fill="#fff"><circle cx="36" cy="20" r="7"/><circle cx="36" cy="38" r="7"/><circle cx="36" cy="55" r="7"/><circle cx="36" cy="73" r="7"/><circle cx="36" cy="90" r="7"/><circle cx="124" cy="20" r="7"/><circle cx="124" cy="38" r="7"/><circle cx="124" cy="55" r="7"/><circle cx="124" cy="73" r="7"/><circle cx="124" cy="90" r="7"/></g>',
e:'<rect width="160" height="110" fill="#1b7145"/><path d="M8 6h144v98H8zM8 55h144M52 6v18h56V6M52 104V86h56v18" fill="none" stroke="#fff" stroke-width="2" opacity=".4"/>'+[[80,20],[28,43],[54,43],[80,43],[106,43],[132,43],[35,71],[65,71],[95,71],[125,71],[80,95]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="8" fill="#fff"/><circle cx="${x}" cy="${y}" r="5" fill="${['#e30613','#c8102e','#034694','#034694','#222','#7a003c','#1d428a','#1d428a','#034694','#6cabdd','#6cabdd'][i]}"/>`).join(''),
f:'<rect width="160" height="110" fill="#4a1119"/>'+[[24,'#e0a21b',62],[55,'#3fae6d',44],[86,'#d5323f',30]].map(([y,c,w])=>`<circle cx="26" cy="${y}" r="11" fill="#fff" opacity=".9"/><rect x="45" y="${y-9}" width="48" height="6" rx="3" fill="#fff"/><rect x="45" y="${y+3}" width="62" height="5" rx="3" fill="#fff" opacity=".25"/><rect x="45" y="${y+3}" width="${w}" height="5" rx="3" fill="#fff" opacity=".7"/><rect x="118" y="${y-8}" width="28" height="16" rx="8" fill="${c}"/>`).join(''),
l: '<rect width="160" height="110" fill="#3d195b"/><rect x="14" y="14" width="70" height="10" rx="5" fill="#fff"/><g fill="#fff" opacity=".3"><rect x="14" y="34" width="30" height="13" rx="6"/><rect x="50" y="34" width="30" height="13" rx="6"/><rect x="86" y="34" width="30" height="13" rx="6"/></g><g fill="#fff"><rect x="14" y="57" width="62" height="42" rx="9"/><rect x="84" y="57" width="62" height="42" rx="9"/></g><g fill="#3d195b"><rect x="22" y="65" width="40" height="5" rx="2"/><rect x="22" y="75" width="46" height="5" rx="2"/><rect x="22" y="85" width="34" height="5" rx="2"/></g><path d="M91 91l15-14 12 7 20-19" fill="none" stroke="#1c7a49" stroke-width="5"/>',
m: '<rect width="160" height="110" fill="#33407f"/><g fill="#fff"><circle cx="30" cy="22" r="11"/><circle cx="63" cy="22" r="11" opacity=".55"/><circle cx="96" cy="22" r="11" opacity=".55"/><circle cx="129" cy="22" r="11" opacity=".55"/></g><g fill="#fff" opacity=".22"><rect x="14" y="44" width="132" height="24" rx="8"/><rect x="14" y="74" width="132" height="24" rx="8"/></g><g fill="#fff"><rect x="24" y="53" width="40" height="6" rx="3"/><rect x="24" y="83" width="52" height="6" rx="3"/></g><rect x="112" y="49" width="26" height="14" rx="7" fill="#F2975A"/><rect x="112" y="79" width="26" height="14" rx="7" fill="#5BD08A"/>',
b: '<rect width="160" height="110" fill="#1d2f5e"/><path d="M14 76C34 74 38 60 58 58S82 30 104 28S132 20 146 18" fill="none" stroke="#72aef5" stroke-width="5" stroke-linecap="round"/><path d="M14 80C44 80 60 74 82 70S124 62 146 60" fill="none" stroke="#e5ac33" stroke-width="5" stroke-linecap="round"/><g fill="#fff"><circle cx="58" cy="58" r="6"/><circle cx="104" cy="28" r="6"/><circle cx="82" cy="70" r="6"/></g><path d="M14 94h132" stroke="#fff" stroke-width="2" opacity=".4"/>',
p: '<rect width="160" height="110" fill="#5b1030"/><circle cx="42" cy="44" r="15" fill="#fff"/><path d="M14 92c3-32 53-32 56 0z" fill="#fff"/><g fill="#fff" opacity=".25"><rect x="86" y="26" width="58" height="9" rx="4"/><rect x="86" y="50" width="58" height="9" rx="4"/><rect x="86" y="74" width="58" height="9" rx="4"/></g><g fill="#f0a8c0"><rect x="86" y="26" width="48" height="9" rx="4"/><rect x="86" y="50" width="30" height="9" rx="4"/><rect x="86" y="74" width="40" height="9" rx="4"/></g>',
x: '<rect width="160" height="110" fill="#4b2a94"/><path d="M8 16h144M38 16v50h84V16M60 16v20h40V16M66 66q14 16 28 0" fill="none" stroke="#fff" stroke-width="2" opacity=".45"/><g fill="none" stroke="#c3a8ff" stroke-width="3"><circle cx="50" cy="52" r="7"/><circle cx="108" cy="58" r="6"/><circle cx="74" cy="88" r="6"/><circle cx="96" cy="46" r="8"/></g><g fill="#fff"><circle cx="76" cy="32" r="10"/><circle cx="70" cy="56" r="8"/></g>',
t: '<rect width="160" height="110" fill="#0e5f4c"/><path d="M62 20l-34 16 10 24 12-5v38h60V55l12 5 10-24-34-16c-4 12-32 12-36 0z" fill="#fff"/><path d="M70 23v70M90 23v70" stroke="#0e5f4c" stroke-width="9"/>',
s: '<rect width="160" height="110" fill="#3d3568"/><path d="M62 50V38a18 18 0 0 1 36 0v12" fill="none" stroke="#fff" stroke-width="7"/><rect x="50" y="48" width="60" height="44" rx="12" fill="#fff"/><circle cx="80" cy="67" r="6" fill="#3d3568"/><path d="M80 70v11" stroke="#3d3568" stroke-width="5" stroke-linecap="round"/>',
};
const ITEMS = [
  { n: 13, day: '2. Januar', pic: 'x', t: 'Jeder Schuss im Profil', s: 'Schusskarte, Werte pro Spiel und Titel', href: 'fussball/?zeig=profil' },
  { n: 12, day: '2. Januar', pic: 'y', t: 'Neue Farben', s: 'Orange für Basketball, Violett für Fussball', href: './' },
  { n: 11, day: '2. Januar', pic: 'd', t: 'Tage wischen', s: 'Im Fussball seitlich wischen wechselt den Tag', href: 'fussball/' },
  { n: 10, day: '2. Januar', pic: 'h', t: 'Live auf Mein Sport', s: 'Alle laufenden Spiele deiner Teams untereinander', href: './' },
  { n: 9, day: '2. Januar', pic: 'w', t: 'Live-Spiele als Kacheln', s: 'Alle laufenden Fussballspiele auf einen Blick', href: 'fussball/' },
  { n: 8, day: '2. Januar', pic: 'y', t: 'App-Symbol wählen', s: 'Neues Symbol und drei weitere unter «Ich»', href: './?me=1' },
  { n: 6, day: '2. Januar', pic: 'o', t: '«Meine» als Stern', s: 'Nur Spiele deiner Teams, Knopf oben rechts', href: 'fussball/?zeig=stern' },
  { n: 5, day: '2. Januar', pic: 'h', t: 'Neue Fussball-Seite', s: 'Dein Spiel oben, Ligen zum Aufklappen', href: 'fussball/' },
  { n: 4, day: '2. Januar', pic: 'q', t: 'Deine Teams im Fussball', s: 'Unter «Meine» jedes Team auf einen Blick', href: 'fussball/?zeig=meine' },
  { n: 3, day: '1. Januar', pic: 'a', t: 'Neue Aufstellung', s: 'Ein Team gross auf dem Platz, mit Fotos', href: 'fussball/?zeig=aufstellung' },
  { n: 3, day: '1. Januar', pic: 'k', t: 'Spielerprofil', s: 'Steckbrief und Karriere in einem Reiter', href: 'fussball/?zeig=profil' },
  { n: 3, day: '1. Januar', pic: 'i', t: 'Alles unter «Ich»', s: 'Alle Einstellungen auf einer Seite', href: './?me=1' },
  { n: 2, day: '1. Januar', pic: 'l', t: 'Seite der Premier League', s: 'Alles zur Liga an einem Ort', href: 'fussball/?liga=pl' },
  { n: 1, day: '1. Januar', pic: 'v', t: 'Vorschau vor dem Spiel', s: 'Form, Ausfälle und Duelle', href: 'fussball/?zeig=vorschau' },
  { n: 1, day: '1. Januar', pic: 'c', t: 'Chancen-Tabelle', s: 'Wer hatte Glück, wer Pech?', href: 'fussball/?zeig=chancen' },
  { n: 1, day: '1. Januar', pic: 'e', t: 'Elf der Woche', s: 'Die besten elf auf dem Feld', href: 'fussball/?zeig=elf' },
  { n: 1, day: '1. Januar', pic: 'f', t: 'Wer fehlt?', s: 'Neuer Reiter auf der Teamseite', href: 'fussball/?zeig=ausfaelle' },
  { n: 0, day: '1. Januar', pic: 'm', t: 'Mein Sport', s: 'Alle Partien als Liste und Kalender', href: './' },
  { n: 0, day: '1. Januar', pic: 'b', t: 'Spielbericht', s: 'Premier League mit Verlauf und Chancen', href: 'fussball/?zeig=bericht' },
  { n: 0, day: '1. Januar', pic: 'p', t: 'Team- und Spielerseiten', s: 'Premier League mit Form und Statistik', href: 'fussball/?zeig=team' },
  { n: 0, day: '30. Dezember', pic: 't', t: 'Trikot-Ansicht', s: 'Farben deiner Teams, Schalter unter «Ich»', href: './?me=1' },
  { n: 0, day: '30. Dezember', pic: 's', t: 'PIN und Geräte', s: 'Angemeldete Geräte sehen, unter «Ich»', href: './?me=1' },
];
const LATEST = Math.max(...ITEMS.map((i) => i.n));
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const seen = () => { try { localStorage.setItem(KEY, String(LATEST)); } catch { /* privates Fenster */ } };

const list = (items) => `<ul>${items.map((i) => `<li><a href="${ROOT}${i.href.replace(/^\.\//, '')}"><svg viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${PIC[i.pic]}</svg><span><b>${i.t}</b><small>${i.s}</small></span><i aria-hidden="true">›</i></a></li>`).join('')}</ul>`;
let dlg = null;
function open(all) {
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.className = 'nu'; dlg.setAttribute('aria-labelledby', 'nuT');
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-nu]')) dlg.close(); });
    // Ziehen und Wischen im Fenster soll die Seite dahinter nicht neu laden oder umschalten
    for (const t of ['touchstart', 'touchmove', 'touchend']) dlg.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    document.body.append(dlg);
  }
  const old = Number(get(KEY) || 0), fresh = ITEMS.filter((i) => i.n > Math.min(old, LATEST - 1)), days = [...new Set(ITEMS.map((i) => i.day))];
  const body = all ? days.map((d) => `<h3>${d}</h3>${list(ITEMS.filter((i) => i.day === d))}`).join('') : `<p>Update vom ${fresh[0].day}</p>${list(fresh)}`;
  dlg.innerHTML = `<div class="nu-in"><div class="nu-b"><h2 id="nuT" tabindex="-1" autofocus>${all ? 'Was ist neu' : 'Neu in der App'}</h2>${body}</div><button type="button" class="nu-ok" data-nu>${all ? 'Schliessen' : 'Alles klar'}</button></div>`;
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.nu-b').scrollTop = 0;
  seen();
}
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('[data-act="neu-open"]')) return;
  document.querySelector('dialog[open]')?.close();
  open(true);
});

// Beim Öffnen der App: nur auf der ersten Seite einer Sitzung und nie über einer Mitteilung, einem Link oder einem anderen Fenster
function start() {
  if (window.__elRedirect) return; // start-boot.js führt gleich zur gewählten Startseite
  if (!get('el-profile-name')) { seen(); return; } // neu dabei: alles ist neu, kein Hinweis
  let first = true;
  try { first = !sessionStorage.getItem('el-neu-s'); sessionStorage.setItem('el-neu-s', '1'); } catch { /* privates Fenster */ }
  if (!first || location.search || Number(get(KEY) || 0) >= LATEST) return;
  const busy = () => document.hidden || document.querySelector('.app-opener, dialog[open], [role="dialog"], [aria-modal="true"]');
  let wait = null;
  const go = () => {
    if (wait) return;
    const end = Date.now() + 30000;
    wait = setInterval(() => {
      if (Date.now() > end) clearInterval(wait);
      else if (!busy()) { clearInterval(wait); open(false); }
    }, 400);
  };
  addEventListener('app-ready', go, { once: true });
  setTimeout(go, 6000); // Daten schon da oder keine Verbindung
}
start();
