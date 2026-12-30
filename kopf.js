// Gemeinsamer Kopf am Laptop (ab 1100 px, Stile in laptop.css): Bereiche in der ersten Zeile, Wettbewerbe und Ansichten in der
// zweiten. Steht als erstes Element im Kopf jeder Seite (.lt-head) und baut sich dort ein, bevor die Seite gezeichnet wird.
// Die Knöpfe tragen dieselben Angaben (data-tab, data-view, data-act) wie die Umschalter am Handy; die Seiten reagieren gleich darauf.
(function () {
  var me = document.currentScript, root = new URL('.', me.src).pathname, path = location.pathname;
  var page = /\/basketball\/euroleague\//.test(path) ? 'el' : /\/basketball\/sbl\//.test(path) ? 'sbl' : /\/basketball\/2liga\//.test(path) ? '2liga' : /\/fussball\//.test(path) ? 'fb' : 'ms';
  var bb = page === 'el' || page === 'sbl' || page === '2liga';
  var TITLE = { el: 'EuroLeague', sbl: 'SB League', '2liga': '2. Liga', fb: 'Fussball', ms: 'Mein Sport' };
  var VIEWS = {
    el: [['data-tab="spiel"', 'Spieltag'], ['data-tab="news"', 'News'], ['data-tab="teams"', 'Teams']],
    sbl: [['data-view="spiele"', 'Spiele'], ['data-view="tabelle"', 'Tabelle'], ['data-view="spieler"', 'Spieler']],
    '2liga': [['data-view="spiele"', 'Spiele'], ['data-view="tabelle"', 'Tabelle']],
    fb: [['data-view="all"', 'Spiele'], ['data-view="mine"', 'Meine'], ['data-act="fb-tables" aria-haspopup="dialog"', 'Tabellen']],
  };
  var link = function (href, txt, on) { return '<a href="' + root + href + '"' + (on ? ' aria-current="page"' : '') + '>' + txt + '</a>'; };
  var html = (page === 'ms' ? '' : '<h1 class="lt-only sr-only">' + TITLE[page] + '</h1>')
    + '<nav class="lt-only lt-areas" aria-label="Bereiche"><span class="lt-logo">Mein Sport</span>' + link('', 'Heute', page === 'ms')
    + link('basketball/euroleague/', 'Basketball', bb) + link('fussball/', 'Fussball', page === 'fb') + '</nav>';
  if (page === 'ms') {
    html += '<button type="button" class="lt-only theme-btn" id="themeBtn" data-act="theme" aria-label="Hell oder dunkel"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></button>'
      + '<button type="button" class="lt-only theme-btn profile-btn" id="profileBtn" data-act="me" aria-haspopup="dialog" aria-label="Profil"></button>';
  } else {
    html += '<div class="lt-only lt-r2">' + (bb ? '<nav class="lt-comps" aria-label="Wettbewerb">' + link('basketball/euroleague/', 'EuroLeague', page === 'el') + link('basketball/sbl/', 'SB League', page === 'sbl') + link('basketball/2liga/', '2. Liga', page === '2liga') + '</nav>' : '')
      + '<div class="lt-views" role="group" aria-label="Ansicht">' + VIEWS[page].map(function (v, i) { return '<button type="button" ' + v[0] + (i === 0 ? ' aria-current="page"' : '') + '>' + v[1] + '</button>'; }).join('') + '</div></div>';
  }
  me.insertAdjacentHTML('afterend', html);
  document.body.classList.add('lt-' + page);
})();
