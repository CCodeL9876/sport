// Gewähltes App-Symbol (Seite «Ich»): Verweise auf Symbol und Manifest tauschen. Handy und Browser übernehmen sie, wenn man die App zum
// Home-Bildschirm hinzufügt. Die Wahl kann auch im Link stehen (?symbol=ball), weil Home-App und Safari getrennte Speicher haben.
(function () {
  var IDS = ['diagonal', 'ball', 'stern', 'trikot', 'euroleague']; // «halb» = icon.svg, icon-180.png, manifest.webmanifest
  var root = new URL('.', document.currentScript.src).pathname;
  var set = window.setAppSymbol = function (id) {
    var own = IDS.indexOf(id) >= 0;
    var put = function (rel, file) { var l = document.querySelector('link[rel="' + rel + '"]'); if (l) l.href = root + file; };
    put('icon', own ? 'symbole/' + id + '.svg' : 'icon.svg');
    put('apple-touch-icon', own ? 'symbole/' + id + '-180.png' : 'icon-180.png');
    put('manifest', own ? 'manifest-' + id + '.webmanifest' : 'manifest.webmanifest');
  };
  var id = '', u = new URL(location.href), q = u.searchParams.get('symbol');
  try {
    if (q === 'halb' || IDS.indexOf(q) >= 0) localStorage.setItem('el-symbol', q);
    id = localStorage.getItem('el-symbol') || '';
  } catch (e) { id = q || ''; }
  if (q !== null) { u.searchParams.delete('symbol'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
  if (id && id !== 'halb') set(id);
})();
