// Tests für die reinen Funktionen der Supabase-Funktionen (ohne Netz, ohne Datenbank).
// Auf dem Mac ohne Installation:
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m supabase/functions/tests.mjs
// oder mit Deno: deno run supabase/functions/tests.mjs
import { srLineupStep, fplXi, fplSame, elDetect, elMessage, mapOldb, parseFootballCareer, goalCurrentRows, goalStatMap, tableGap, teamScore, pickMatch, dedupeGoals, parseFd, fplSummary, fplTeamOf, fplPlayerOf, fplCompare, xPoints, plCourse, plDuels, plLists, lineupCodes, fciRound, fciTotals, fciCompare, wonTitles, cmOf, pushOff } from './fussball/index.ts';
import { buildPayload, gameExcitement, parseCollege, mergeLatestGames, pinWeak } from './euroleague/index.ts';

const out = globalThis.print || console.log;
let failed = 0, passed = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++; else { failed++; out(`FEHLER ${name}\n  erhalten: ${JSON.stringify(got)}\n  erwartet: ${JSON.stringify(want)}`); }
};

// --- Fussball: Aufstellung, Sportradar mit Ersatz ---
{
  const now = Date.parse('2027-01-02T14:30:00Z'), ko = '2027-01-02T15:00:00Z', old = '2027-01-02T12:30:00Z', h = (min, d) => ({ at: now - min * 60e3, data: d });
  eq('Aufstellung: nichts gespeichert', srLineupStep(null, ko, now), 'load');
  eq('Aufstellung: gemerkter Fehler nimmt den Ersatz', [srLineupStep(h(2, { available: false, n: 1 }), ko, now), srLineupStep(h(2, { available: false, n: 3 }), old, now)], ['bb', 'bb']);
  eq('Aufstellung: nach 15 Min. erneut fragen', srLineupStep(h(16, { available: false, n: 3 }), ko, now), 'load');
  eq('Aufstellung: nach 8 Versuchen nur noch Ersatz', srLineupStep(h(60, { available: false, n: 8 }), ko, now), 'bb');
  eq('Aufstellung: vorhanden', [srLineupStep(h(10, { available: true }), ko, now), srLineupStep(h(600, { available: true }), old, now), srLineupStep(h(10, { available: true }), ko, now, true)], ['hit', 'hit', 'load']);
}
// --- Fussball: Listen der Ligaseite ---
{
  const P = (code, x) => ({ code, n: `P${code}`, t: 1, st: 'a', news: '', ch: null, g: 0, a: 0, min: 900, ...x });
  const st = { teams: [{ id: 1, n: 'Arsenal' }, { id: 2, n: 'Chelsea' }], players: [P(1, { g: 5, a: 1 }), P(2, { g: 5, a: 3, st: 'i' }), P(3, { a: 4, st: 'd', ch: 75 }), P(4, { st: 's' }), P(5, { st: 'i', min: 0 }), P(6, { st: 'd', ch: 100 }), P(7, { st: 'n' })] };
  const d = plLists(st, [{ ev: 1, h: 1, a: 2 }, { ev: null, h: 2, a: 1 }]);
  eq('Liga: Torschützen, bei Gleichstand mehr Vorlagen zuerst', d.scorers.map((p) => p.code), [2, 1]);
  eq('Liga: Vorlagen', d.assists.map((p) => p.code), [3, 2, 1]);
  eq('Liga: Ausfälle nach Bedeutung, ohne Einsatz und 100 % weggelassen', d.outs.map((p) => p.code), [2, 3, 4]);
  eq('Liga: nur angesetzte Paarungen', d.fx, [[1, 'Arsenal', 'Chelsea']]);
}
// --- Fussball: erwartete Punkte, Saisonverlauf, Duelle ---
{
  const r = (x) => Math.round(x * 100) / 100;
  eq('xPoints gleich stark', xPoints(1.3, 1.3).map(r)[0] === xPoints(1.3, 1.3).map(r)[1], true);
  eq('xPoints ohne Chancen = Remis', xPoints(0, 0), [1, 1]);
  eq('xPoints klar besser', xPoints(3, 0.5)[0] > 2.5 && xPoints(3, 0.5)[1] < 0.3, true);
  const T = [['Arsenal', 3], ['Manchester City', 43], ['Manchester United', 1], ['Liverpool', 14]].map(([n, code], i) => ({ id: i + 1, code, n, s: n.slice(0, 3) }));
  const f = (ev, h, a, hs, as, fin = true) => ({ ev, h, a, hs, as, fin, utc: `2026-08-${10 + ev}T15:00:00Z` });
  const S = [f(1, 1, 2, 2, 0), f(1, 3, 4, 1, 1), f(2, 2, 3, 3, 0), f(2, 4, 1, 1, 0), f(3, 1, 3, null, null, false)];
  const fd = [{ h: 'Arsenal', a: 'Man City', xg: [0.3, 2.5], gls: [2, 0] }, { h: 'Man United', a: 'Liverpool', xg: [1, 1], gls: [1, 1] }, { h: 'Man City', a: 'Man United', xg: null, gls: [3, 0] }];
  const c = plCourse(T, S, fd), of = (code) => c.teams.find((t) => t.code === code);
  eq('plCourse Runden', [c.rounds, c.n, c.xn], [[1, 2], 4, 2]);
  eq('plCourse Plätze', c.teams.map((t) => [t.code, t.r, t.p]), [[14, [2, 1], [1, 4]], [43, [4, 2], [0, 3]], [3, [1, 3], [3, 3]], [1, [3, 4], [1, 1]]]);
  eq('plCourse nur Spiele mit xG', [of(3).c.p, of(3).c.r, of(3).c.n, of(43).c.p, of(43).c.xr], [3, 1, 1, 0, 1]);
  eq('plCourse ohne xG', plCourse(T, S, []).teams[0].c, null);
  eq('plCourse vor dem Start', plCourse(T, [], []).rounds, []);
  const d = plDuels(T, [['2025-03-01', 'Man United', 'Liverpool', 0, 3], ['2026-01-05', 'Liverpool', 'Man United', 2, 2], ['2025-04-01', 'Man City', 'Liverpool', 4, 0], ['2024-01-05', 'Liverpool', 'Man United', 0, 1]], T[3], T[2]);
  eq('plDuels', [d.n, d.w, d.d, d.l, d.last[0].d, d.last[1].as], [3, 1, 1, 1, '2026-01-05', 3]);
  eq('plDuels keine', plDuels(T, [], T[0], T[1]).n, 0);
}

// --- Fussball: Teamseite und Spielerprofil ---
{
  const T = [['Arsenal', 3], ['Manchester City', 43], ['Manchester United', 1], ['Tottenham Hotspur', 6], ['Nottingham Forest', 17], ['Hull City', 88], ['Brighton', 36], ['Bournemouth', 91], ['Liverpool', 14]].map(([n, code], id) => ({ id, code, n }));
  const c = (q) => fplTeamOf(T, q)?.code ?? null;
  eq('fplTeamOf', ['Manchester United', 'Man United', 'Man City', 'Tottenham', "Nott'm Forest", 'Hull', 'Brighton & Hove Albion', 'AFC Bournemouth', '14', 'Real Madrid', ''].map(c), [1, 1, 43, 6, 17, 88, 36, 91, 14, null, null]);
  const P = [['Wirtz', 'Florian Wirtz', 8], ['Nyoni', 'Trey Nyoni', 8], ['João Pedro', 'João Pedro Junqueira de Jesus', 8], ['Ødegaard', 'Martin Ødegaard', 0], ['B.Fernandes', 'Bruno Borges Fernandes', 2], ['M.Fernandes', 'Mateus Fernandes', 2], ['Mac Allister', 'Alexis Mac Allister', 8]].map(([n, fn, t]) => ({ n, fn, t }));
  const f = (n, t) => fplPlayerOf(P, n, t)?.n ?? null;
  eq('fplPlayerOf', [f('F. Wirtz', [8]), f('Treymaurice Nyoni', [8, 0]), f('J. Pedro', [8]), f('G. Jesus', [8]), f('M. Odegaard', [0]), f('B. Fernandes (Pen.)', [2]), f('Fernandes', [2]), f('A. Mac Allister', [8]), f('F. Wirtz', [0])],
    ['Wirtz', 'Nyoni', 'João Pedro', null, 'Ødegaard', 'B.Fernandes', null, 'Mac Allister', null]);
  const q = (min, xa) => ({ pos: 3, min, xa, a: 0, xg: 0, rec: 0, tk: 0 }), list = [q(900, 1), q(900, 3), q(1800, 4), q(90, 5)];
  eq('fplCompare Rang pro 90 Min.', [fplCompare(list, list[2], 18).n, fplCompare(list, list[2], 18).rows[0]], [3, { k: 'Erwartete Vorlagen', v: 0.2, r: 2 }]);
  eq('fplCompare zu wenig Minuten', fplCompare(list, list[3], 18), { need: 700, n: 0, rows: [] });
}

// --- Fussball: Spielbericht ---
{
  const g = (m, s, n) => ({ m, s, n });
  eq('dedupeGoals doppelt gemeldet', dedupeGoals([g('45+8', 2, 'Treymaurice Nyoni'), g('45', 2, 'T. Nyoni'), g('62', 2, 'A. Mac Allister')]), [g('45+8', 2, 'T. Nyoni'), g('62', 2, 'A. Mac Allister')]);
  eq('dedupeGoals echter Doppelpack', dedupeGoals([g('45+1', 1, 'A. Isak'), g('45+4', 1, 'A. Isak'), g('60', 1, 'A. Isak')]).length, 3);
  eq('dedupeGoals Penalty bleibt', dedupeGoals([g('30', 1, 'John McGinn (Pen.)'), g('30', 1, 'J. McGinn')]), [g('30', 1, 'J. McGinn (Pen.)')]);
  eq('dedupeGoals ohne Minute', dedupeGoals([g('', 1, 'B. Saka'), g('', 1, 'Bukayo Saka')]).length, 2);
  const csv = '\uFEFFDiv,Date,Time,HomeTeam,AwayTeam,FTHG,FTAG,Referee,HxG,AxG,HS,AS,HST,AST,HF,AF,HC,AC,HY,AY,HR,AR\r\nE0,30/12/2026,20:15,Aston Villa,Liverpool,2,5,A Madley,2.23,3.39,18,22,7,10,9,12,9,5,2,2,1,0\r\nE0,31/12/2026,20:15,Man United,Hull,,,,,,,,,,,,,,,,,\r\n';
  const fd = parseFd(csv);
  eq('parseFd Werte', [fd[0].d, fd[0].ref, fd[0].xg, fd[0].st.away.shots, fd[0].st.home.red], ['2026-12-30', 'A. Madley', [2.23, 3.39], 22, 1]);
  eq('parseFd leere Felder', [fd[1].xg, fd[1].st.home.shots], [null, null]);
  eq('parseFd Fehlerseite', parseFd('<html>'), []);
  eq('fplSame Man United', fplSame('Man United', 'Manchester United'), true);
  const p = (id, min, xg, x = {}, fxs = [7]) => ({ id, stats: { expected_goals: String(xg), starts: 1, recoveries: 3, ...x }, explain: fxs.map((f) => ({ fixture: f, stats: [{ identifier: 'minutes', value: min }] })) });
  const boot = { players: { 1: 'Villa-Mann', 2: 'Wirtz', 3: 'Bank' }, info: { 1: [7, 11, 2], 2: [14, 22, 3], 3: [14, 33, 4] } };
  const fx = { id: 7, started: true, finished: true, team_h: 7, team_a: 14, stats: [{ identifier: 'bps', h: [{ element: 1, value: 5 }], a: [{ element: 2, value: 66 }] }, { identifier: 'goals_scored', h: [], a: [{ element: 2, value: 1 }] }, { identifier: 'red_cards', h: [{ element: 1, value: 1 }], a: [] }] };
  const sm = fplSummary({ elements: [p(1, 39, 0.4), p(2, 90, 1.11), p(3, 0, 0)] }, [fx, { id: 8, started: false }], boot);
  eq('fplSummary xG', sm[7].xg, [0.4, 1.11]);
  eq('fplSummary bester Spieler', [sm[7].best[0].n, sm[7].best[0].g, sm[7].best[0].p, sm[7].best.length], ['Wirtz', 1, 66, 2]);
  eq('fplSummary Platzverweis', sm[7].red, [{ n: 'Villa-Mann', s: 1, m: 39 }]);
  eq('fplSummary Startelf', [sm[7].xi, sm[7].subs], [[[[11, 2]], [[22, 3]]], [[], []]]);
  const eleven = (o) => [1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4].map((pos, i) => [o + i, pos]), R = { xi: [eleven(100).reverse(), eleven(200)], subs: [[[150, 3]], []] };
  const pl = [...eleven(100), ...eleven(200), [150, 3]].map(([code]) => ({ code, t: code < 200 ? 1 : 2, n: code === 150 ? 'B.Fernandes' : `Name${code}`, fn: code === 101 ? 'Name101 Silva' : 'Kai Muster', cc: 'de' }));
  const xd = fplXi(R, pl, { 100: [1, 22], 200: [9, 5] });
  eq('fplXi Startelf nach Position', [xd.home.start.length, xd.home.start[0].pos, xd.home.start[10].pos, xd.home.start[0].no, xd.away.start[0].no], [11, 'TW', 'ST', 22, '']);
  eq('fplXi Namen', [xd.home.start.find((x) => x.code === 101).n, xd.home.start.find((x) => x.code === 102).n, xd.home.bench, xd.home.benchCode], ['Name101', 'K. Name102', ['K. Fernandes'], [150]]);
  eq('fplXi unvollständig', fplXi({ xi: [eleven(100).slice(1), eleven(200)] }, pl), null);
  eq('fplSummary nur begonnene Spiele', Object.keys(sm), ['7']);
  eq('fplSummary Doppelrunde ohne xG', fplSummary({ elements: [p(1, 90, 0.4, {}, [7, 9])] }, [fx], boot)[7].xg, null);
}

// --- Fussball: dasselbe Spiel in zwei Quellen (falsche Resultate bei «City», «Real» …) ---
{
  const at = '2026-12-19T12:30:00Z', L = (...x) => x.map(([h, a]) => ({ h, a, utc: at })), get = (x) => ({ h: x.h, a: x.a, at: Date.parse(x.utc) });
  const find = (h, a, list) => { const r = pickMatch({ h, a, utc: at }, list, get, 20 * 60 * 1000); return r ? `${r.h}-${r.a}` : null; };
  const efl = L(['Bristol City', 'Cardiff City'], ['Swansea', 'Preston'], ['Lincoln City', 'West Brom'], ['West Ham', 'Norwich']);
  eq('pickMatch Swansea City', find('Swansea City', 'Preston North End', efl), 'Swansea-Preston');
  eq('pickMatch Cardiff', find('Bristol City', 'Cardiff City', efl), 'Bristol City-Cardiff City');
  eq('pickMatch City fehlt in der Liste', find('Stoke City', 'Hull City', efl), null);
  eq('pickMatch West Ham', find('West Ham United', 'Norwich City', efl), 'West Ham-Norwich');
  eq('pickMatch West Bromwich', find('Lincoln City', 'West Bromwich Albion', efl), 'Lincoln City-West Brom');
  const cl = L(['Manchester United', 'Bayer Leverkusen'], ['Manchester City', 'Napoli'], ['Real Betis', 'Lille'], ['Real Madrid', 'PSV Eindhoven'], ['Inter', 'Atletico Madrid'], ['Como', 'AEK Athens'], ['Bodo/Glimt', 'LASK'], ['Bayern Munich', 'Slavia Prague'], ['Borussia Dortmund', 'Arsenal'], ['Borussia Monchengladbach', 'Mainz 05']);
  eq('pickMatch Man City', find('Manchester City', 'SSC Napoli', cl), 'Manchester City-Napoli');
  eq('pickMatch Man United', find('Manchester United', 'Bayer 04 Leverkusen', cl), 'Manchester United-Bayer Leverkusen');
  eq('pickMatch Real Madrid', find('Real Madrid', 'PSV', cl), 'Real Madrid-PSV Eindhoven');
  eq('pickMatch Inter', find('FC Internazionale Milano', 'Atlético Madrid', cl), 'Inter-Atletico Madrid');
  eq('pickMatch Como/AEK', find('Como 1907', 'PAE AEK', cl), 'Como-AEK Athens');
  eq('pickMatch Bodø', find('FK Bodø/Glimt', 'LASK Linz', cl), 'Bodo/Glimt-LASK');
  eq('pickMatch Bayern', find('FC Bayern München', 'SK Slavia Praha', cl), 'Bayern Munich-Slavia Prague');
  eq('pickMatch Gladbach', find('Borussia Mönchengladbach', '1. FSV Mainz 05', cl), 'Borussia Monchengladbach-Mainz 05');
  eq('pickMatch Real Sociedad fehlt', find('Real Sociedad', 'Getafe', cl), null);
  eq('teamScore City/United', teamScore('Manchester City', 'Manchester United'), 0);
}

// --- PIN: zu leicht zu erraten ---
eq('pinWeak', ['111111', '123456', '987654', '890123', '482915', '112233'].map(pinWeak), [true, true, true, true, false, false]);

// --- EuroLeague: beendetes Spiel vor Rundenabschluss im Spielerprofil ---
{
  const base = { avg: { gp: 2, gs: 1, min: 20, pts: 10, reb: 4, oreb: 1, ast: 2, stl: 1, tov: 2, blk: 0, fd: 3, pir: 12, pm: 2, fg2: [3, 6], fg3: [1, 3], ft: [1, 2], fga: 9, fta: 2, fg2p: 50, fg3p: 33.3, ftp: 50 },
    games: [{ utc: '2026-11-10T19:00:00', pts: 8 }, { utc: '2026-11-17T19:00:00', pts: 12 }] };
  const p = { min: '30:00', start: true, pts: 22, reb: 7, oreb: 2, ast: 5, stl: 2, tov: 1, blk: 1, pir: 27, pm: 9, fg2: [6, 9], fg3: [2, 4], ft: [4, 4] };
  const out = mergeLatestGames(base, [{ r: 12, utc: '2026-11-24T19:00:00', home: 'PAN', away: 'OLY', hs: 88, as: 80, team: 'PAN', p }]);
  eq('mergeLatest Spiele', out.avg.gp, 3);
  eq('mergeLatest Punkte', out.avg.pts, 14);
  eq('mergeLatest Minuten', out.avg.min, 23.3);
  eq('mergeLatest Startformation', out.avg.gs, 2);
  eq('mergeLatest Zeile vorläufig', [out.games.length, out.games.at(-1).prov, out.games.at(-1).pts], [3, true, 22]);
  eq('mergeLatest ohne Einsatz', mergeLatestGames(base, [{ r: 12, utc: 'x', p: { ...p, min: '' } }]).avg.gp, 2);
}

// --- EuroLeague: College aus der Wikipedia-Infobox ---
eq('parseCollege nowrap-Liste', parseCollege("| high_school = [[Grant High School|Grant]]\n| college = * {{nowrap|[[Eastern Arizona College|Eastern Arizona]] (2008–2010)}}\n* {{nowrap|[[Lamar Cardinals basketball|Lamar]] (2010–2012)}}\n| draft_year = 2012").map((c) => [c.team, c.from, c.to, c.article]),
  [['Eastern Arizona', 2008, 2010, 'Eastern Arizona College'], ['Lamar', 2010, 2012, 'Lamar Cardinals basketball']]);
eq('parseCollege einfach', parseCollege("| college = [[Duke Blue Devils men's basketball|Duke]] (2015–2016)\n| draft_year = 2016").map((c) => c.team), ['Duke']);
eq('parseCollege ubl', parseCollege("| college = {{ubl|[[Butler Community College|Butler CC]] (2010–2012)|[[Kansas State Wildcats|Kansas State]] (2012–2014)}}").map((c) => c.team), ['Butler CC', 'Kansas State']);
eq('parseCollege ohne Feld', parseCollege("| years1 = 2012\n| team1 = X"), []);

// --- Fussball: FPL-Namen. Die Zuordnung in fplApply verlangt Heim UND Gast, weil einzelne Namen zu ähnlich sind ---
eq('fplSame Man City', fplSame('Man City', 'Manchester City'), true);
eq('fplSame Spurs', fplSame('Spurs', 'Tottenham Hotspur'), true);
eq('fplSame Newcastle', fplSame('Newcastle', 'Newcastle United'), true);
eq('fplSame Arsenal/Chelsea', fplSame('Arsenal', 'Chelsea'), false);
// Bekannte Schwäche des Präfix-Vergleichs (darum Heim UND Gast): die beiden Manchester-Klubs gelten einzeln als gleich
const pair = (fh, fa, h, a) => fplSame(fh, h) && fplSame(fa, a);
eq('Paar United–Arsenal ≠ City–Chelsea', pair('Man Utd', 'Arsenal', 'Manchester City', 'Chelsea'), false);
eq('Paar City–Chelsea', pair('Man City', 'Chelsea', 'Manchester City', 'Chelsea'), true);

// --- Fussball: OpenLigaDB ---
const oldb = (extra) => ({ matchID: 1, matchDateTimeUTC: '2026-11-07T12:00:00Z', team1: { teamName: 'A' }, team2: { teamName: 'B' }, goals: [], matchResults: [], ...extra });
const lg = { id: 'bl2' }, ko = Date.parse('2026-11-07T12:00:00Z');
eq('oldb vor Anpfiff', mapOldb(lg, oldb({}), ko - 60000).st, 'pre');
eq('oldb läuft', mapOldb(lg, oldb({ goals: [{ matchMinute: 10, scoreTeam1: 1, scoreTeam2: 0, goalGetterName: 'X' }] }), ko + 30 * 60000).hs, 1);
const fin = mapOldb(lg, oldb({ matchIsFinished: true, matchResults: [{ resultTypeID: 2, pointsTeam1: 2, pointsTeam2: 1 }] }), ko + 3 * 3600e3);
eq('oldb Endstand', [fin.st, fin.hs, fin.as], ['ft', 2, 1]);

// --- Fussball: Karriere aus Wikipedia ---
const car = parseFootballCareer('| years1 = 2015–2018 | clubs1 = [[FC Basel]] | caps1 = 50 | goals1 = 7\n| nationalyears1 = 2016– | nationalteam1 = [[Switzerland national football team|Switzerland]]');
eq('Karriere Klub', car.find((c) => c.kind === 'club'), { kind: 'club', team: 'FC Basel', loan: false, from: 2015, to: 2018, gp: 50, g: 7 });
eq('Karriere Nationalteam offen', car.find((c) => c.kind === 'nat')?.to, null);

// --- EuroLeague-Mitteilungen: Viertel, Verlängerung, Schluss ---
const G = (status, period, clock, hs, as) => ({ code: 7, utc: '2026-11-11T19:45:00Z', home: 'OLY', away: 'MAD', status, period, clock, hs, as });
const run = (seq) => { let st; const evs = []; for (const [g, pq] of seq) { const r = elDetect(g, st, pq || 0); st = r.st; if (r.ev) { if (r.ev.kind === 'final') st.final = true; evs.push(r.ev.kind + (r.ev.q || '')); } } return evs; };
eq('ganzes Spiel mit Verlängerung', run([[G('live', '', '', 0, 0)], [G('live', '1', '08:10', 4, 2)], [G('live', '1', '00:00', 22, 18)], [G('live', '1', '00:00', 22, 18)],
  [G('live', '2', '09:30', 24, 18)], [G('live', '', '00:00', 40, 44), 2], [G('live', '3', '05:00', 50, 55)], [G('live', '4', '09:50', 60, 60)],
  [G('live', '5', '04:00', 82, 80)], [G('final', '', '00:00', 91, 88)], [G('final', '', '00:00', 91, 88)]]), ['q1', 'q2', 'q3', 'ot', 'final']);
eq('mitten im Spiel entdeckt: nichts nachmelden', run([[G('live', '3', '05:00', 50, 55)], [G('live', '4', '09:00', 60, 62)], [G('final', '', '', 70, 75)]]), ['q3', 'final']);
eq('nie live gesehen: kein Schluss', run([[G('final', '', '', 70, 75)]]), []);
const nm = (c) => c, ev = { g: G('final', '', '', 91, 88), kind: 'final', hs: 91, as: 88 };
eq('Sieg-Text', elMessage(ev, new Set(['OLY']), nm, 0).title, '🏀 Vamooooos! Sieg für OLY');
eq('Niederlage-Text', elMessage(ev, new Set(['MAD']), nm, 0).title, '😤 Niederlage für MAD');

// --- EuroLeague: Phase im Spielplan, Spannungs-Bewertung ---
const game = (code, round, phase) => ({ gameCode: code, round, phaseType: { code: phase }, utcDate: '2026-04-01T18:00:00', played: true,
  local: { club: { code: 'AAA', name: 'A' }, score: 80 }, road: { club: { code: 'BBB', name: 'B' }, score: 70 } });
const pay = await buildPayload({ data: [game(1, 38, 'RS'), game(2, 39, 'PI')] }, new Date('2026-07-01'), async () => null);
eq('Phase wird mitgegeben', pay.games.map((g) => g.ph), ['RS', 'PI']);
const row = (t, a, b) => ({ MARKERTIME: t, POINTS_A: a, POINTS_B: b, PLAYER: 'X, Y' });
const close = gameExcitement({ FirstQuarter: [row('09:00', 2, 0), row('08:00', 2, 3), row('07:00', 5, 3)], SecondQuarter: [], ThirdQuarter: [], ForthQuarter: [row('00:30', 5, 6), row('00:05', 7, 6)] });
const blow = gameExcitement({ FirstQuarter: [row('09:00', 10, 0)], SecondQuarter: [row('05:00', 30, 5)], ThirdQuarter: [], ForthQuarter: [row('01:00', 60, 20)] });
eq('knappes Spiel schlägt Kantersieg', close.score > blow.score, true);
eq('später Führungswechsel als Grund', close.why, 'Krimi bis zur Schlusssirene');
eq('Verlängerung als Grund', gameExcitement({ FirstQuarter: [row('09:00', 2, 0)], ForthQuarter: [row('00:10', 2, 2)], ExtraTime: [{ PLAYTYPE: 'BP' }, row('01:00', 4, 2)] }).why, 'Verlängerung');

// GOAL-Tabelle mit Abstiegsrunde der Vorsaison: nur die laufende Saison bleibt
{
  const cur = ['Lugano','YB','Sion','SG','FCZ','Servette','Basel','Thun','Lausanne','Luzern','GC','Vaduz'].map((team, i) => ({ team, p: 13 + (i % 2), _g: '|' }));
  const old = ['Luzern','Servette','Lausanne','FCZ','GC','Winterthur'].map((team) => ({ team, p: 31, _g: '|' }));
  const got = goalCurrentRows([...cur, ...old]);
  eq('GOAL Tabelle ohne Vorsaison', got.length === 12 && got.every((r) => r.p < 20), true);
  eq('GOAL Tabelle ohne Doppel unverändert', goalCurrentRows(cur).length, 12);

// GOAL-Statistik: Typen auf die Felder der App abbilden; leere Werte = nicht erfasst
{
  const g = goalStatMap([{ type: 'Ball Possession', home: '58%', away: '42%' }, { type: 'On Target', home: '4', away: '1' }, { type: 'Off Target', home: '3', away: '2' }, { type: 'Corners', home: '', away: '' }, { type: 'Dangerous Attacks', home: '13', away: '5' }]);
  eq('GOAL Ballbesitz', g.home.poss === 58 && g.away.poss === 42, true);
  eq('GOAL Schüsse aus Tor/daneben', g.home.shots, 7);
  eq('GOAL leere Ecken', g.home.corners, null);
  eq('GOAL gefährliche Angriffe', g.away.datt, 5);

// Tabelle ohne neustes Resultat (Liverpool 4:0 Man United fehlt, beide noch 10 Spiele): Spiel als «missing» erkennen
{
  const teams = ['Arsenal', 'Liverpool', 'Manchester United', 'Chelsea', 'Everton', 'Leeds United'];
  const now = Date.parse('2026-11-23T08:00:00Z');
  const ms = [];
  for (let r = 0; r < 11; r++) for (let i = 0; i < 6; i += 2) ms.push({ id: `m${r}${i}`, st: 'ft', hs: 1, as: 0, utc: new Date(now - (12 - r) * 7 * 864e5).toISOString(), h: teams[(i + r) % 6], a: teams[(i + 1 + r) % 6] });
  ms[ms.length - 1] = { ...ms[ms.length - 1] };
  const last = { id: 'lfc', st: 'ft', hs: 4, as: 0, utc: '2026-11-22T16:30:00Z', h: 'Liverpool', a: 'Manchester United' };
  const counts = {}; for (const m of ms) for (const n of [m.h, m.a]) counts[n] = (counts[n] || 0) + 1;
  const rows = teams.map((t) => ({ team: t, p: counts[t] }));
  eq('Tabelle vollständig: nichts fehlt', tableGap(rows, ms, now).length, 0);
  eq('Tabelle ohne letztes Spiel: erkannt', tableGap(rows, [...ms, last], now).join(), 'lfc');
  eq('Nachgezogen: nichts fehlt', tableGap(rows.map((r) => (r.team === 'Liverpool' || r.team === 'Manchester United' ? { ...r, p: r.p + 1 } : r)), [...ms, last], now).length, 0);
}
}
}

// --- Aufstellung mit Foto-Nummern, Steckbrief, Arten der Mitteilungen ---
{
  const st = { teams: [{ id: 1, code: 14, n: 'Liverpool' }, { id: 2, code: 7, n: 'Aston Villa' }],
    players: [{ code: 11, t: 1, n: 'Wirtz', fn: 'Florian Wirtz' }, { code: 12, t: 1, n: 'Chiesa', fn: 'Federico Chiesa' }, { code: 21, t: 2, n: 'McGinn', fn: 'John McGinn' }] };
  const x = lineupCodes({ available: true, home: { start: [{ n: 'J. McGinn', no: 7 }, { n: 'Unbekannt', no: 9 }], bench: [] }, away: { start: [{ n: 'F. Wirtz', no: 7 }], bench: ['F. Chiesa', 'J. McGinn'], benchNo: [14, 3] } }, st, { h: 'Aston Villa', a: 'Liverpool' });
  eq('lineupCodes Startelf', [x.data.home.start.map((p) => p.code), x.data.away.start[0].code], [[21, 0], 11]);
  eq('lineupCodes Bank nur eigenes Team', x.data.away.benchCode, [12, 0]);
  eq('lineupCodes Rückennummern', x.nos, { 11: [1, 7], 12: [1, 14], 21: [2, 7] });
  eq('cmOf', [cmOf('1.76'), cmOf('195'), cmOf(undefined), cmOf('19')], [176, 195, null, null]);
  eq('pushOff nur Ausgeschaltetes, keine fremden Felder', pushOff({ goal: false, lineup: true, x: false, final: 0 }), { goal: false });
}

// --- Schüsse und Werte pro Spiel (FPL-Core-Insights), Titel ---
{
  const teams = [{ id: 1, n: 'Liverpool' }, { id: 2, n: 'Manchester United' }, { id: 3, n: 'Manchester City' }], side = { 10: 1, 11: 1, 20: 2, 21: 2 };
  const st = 'player_id,match_id,minutes_played,total_shots,distance_covered,top_speed\n10,26-27-prem-liverpool-vs-manchester-united,90,2,10000,31\n11,26-27-prem-liverpool-vs-manchester-united,90,,9000,\n20,26-27-prem-liverpool-vs-manchester-united,45,1,,30\n21,26-27-prem-liverpool-vs-manchester-united,0,1,,\n10,26-27-efl-cup-liverpool-vs-manchester-united,90,9,,';
  const H = 'match_id,minute,is_home,player_id,outcome,body_part,xg,start_x,start_y', M = '26-27-prem-liverpool-vs-manchester-united';
  const sh = [H, `${M},50,True,10.0,goal,head,0.5,8,50`, `${M},20,True,11.0,miss,left-foot,0.1,20,40`, `${M},30,False,,save,right-foot,0.2,15,45`].join('\n');
  const r = fciRound(st, sh, teams, (id) => side[id]), g = r['1-2'];
  eq('fciRound nur Liga, nur mit Einsatz', [Object.keys(r), Object.keys(g.p)], [['1-2'], ['10', '11', '20']]);
  eq('fciRound falsch zugeordneter Schuss geht an den, dem er fehlt', [g.s[10].map((x) => x[5]), g.s[11]], [[20, 50], undefined]);
  eq('fciRound Schuss ohne Namen, nur einer kommt in Frage', g.s[20], [[15, 45, 0.2, 's', 'r', 30]]);
  const two = fciRound(st.replace('90,,9000', '90,1,9000'), [H, `${M},20,True,,miss,left-foot,0.1,20,40`].join('\n'), teams, (id) => side[id]);
  eq('fciRound mehrdeutig bleibt weg', two['1-2'].s, {});
  const tot = fciTotals([r, r]);
  eq('fciTotals', [tot[10].n, tot[10].sh, tot[10].km, tot[10].top, tot[20].kmin], [2, 4, 20, 31, 0]);
  const c = fciCompare([{ id: 10, pos: 4, min: 180, g: 2 }, { id: 11, pos: 4, min: 180, g: 0 }], tot, { id: 10, pos: 4, min: 180, g: 2 }, 180);
  eq('fciCompare', [c.n, c.groups[0].t, c.groups[0].rows[0]], [2, 'Abschluss', { k: 'Schüsse', v: 2, d: 1, r: 1 }]);
  eq('wonTitles', wonTitles([{ season: '2023/2024', competition: 'Bundesliga', country: 'Germany', place: 'Winner', won: true }, { season: '2023/2024', competition: 'Bundesliga', country: 'Germany', place: 'Winner', won: true }, { season: '2022/2023', competition: 'Cup', place: '2nd Place', won: false }]), [{ s: '2023/2024', c: 'Bundesliga', l: 'Germany' }]);
}

out(`${passed} bestanden, ${failed} fehlgeschlagen`);
if (failed) throw new Error('Tests fehlgeschlagen');
