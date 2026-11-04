import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMatches, resolveMatches, standings, nextSwissRound, createPlayoffs, FORMATS } from '../src/engine.js';
const event = (format, n = 7, extra = {}) => ({ id: 'test', format, teamIds: Array.from({ length: n }, (_, i) => `T${i + 1}`), bestOf: 1, finalBestOf: 1,
  winPoints: 2, drawPoints: 1, lossPoints: 0, poolCount: 2, qualifiers: 2, bronze: true, swissRounds: 5,
  tiebreaks: ['wins', 'headToHead', 'differential', 'ratio', 'pointsFor'], ...extra });
const finish = (e, matches, id, a = 1, b = 0) => resolveMatches(e, matches.map(m => m.id === id ? { ...m, scoreA: a, scoreB: b, status: 'complete' } : m));
const playAll = (e, original, choose = () => [1, 0]) => {
  let matches = original;
  for (let i = 0; i < 500; i++) {
    const m = matches.find(m => m.status !== 'complete' && !m.pendingReset && m.a && m.b);
    if (!m) return matches;
    matches = finish(e, matches, m.id, ...choose(m));
  }
  throw Error('Progression did not terminate');
};
const completed = (e, a, b, sa, sb, extra = {}) => ({ id: `${a}-${b}`, eventId: e.id, a, b, scoreA: sa, scoreB: sb, pointsA: null, pointsB: null,
  status: 'complete', stage: 'Round robin', round: 1, ...extra });

test('every advertised format has a supported generation path', () => {
  for (const format of Object.keys(FORMATS)) assert.ok(Array.isArray(generateMatches(event(format))));
  assert.throws(() => generateMatches(event('unknown')), /Unknown/);
});
test('seven-team round robin has 21 unique pairings in seven conflict-free rounds', () => {
  const e = event('round-robin'), matches = generateMatches(e);
  assert.equal(matches.length, 21);
  assert.equal(new Set(matches.map(m => [m.a, m.b].sort().join('|'))).size, 21);
  assert.equal(new Set(matches.map(m => m.round)).size, 7);
  for (let r = 1; r <= 7; r++) {
    const participants = matches.filter(m => m.round === r).flatMap(m => [m.a, m.b]);
    assert.equal(new Set(participants).size, participants.length);
  }
});
test('double round robin reverses every fixture, including odd-team rest days', () => {
  const matches = generateMatches(event('double-round-robin'));
  assert.equal(matches.length, 42);
  for (const m of matches.slice(0, 21)) assert.ok(matches.some(n => n.a === m.b && n.b === m.a && n.round === m.round + 7));
});
test('single elimination handles three, five and seven teams with no phantom opponents', () => {
  for (const n of [2, 3, 5, 7, 8, 9]) {
    const e = event('single-elimination', n), original = generateMatches(e), played = playAll(e, original);
    const finals = played.filter(m => m.label === 'Final');
    assert.equal(finals.length, 1); assert.equal(finals[0].status, 'complete');
    assert.equal(finals[0].a, 'T1');
    assert.ok(played.every(m => m.status === 'complete'));
    assert.equal(played.filter(m => !m.autoBye && m.stage !== 'Bronze').length, n - 1);
  }
});
test('double elimination champion has zero or one loss; other teams have exactly two', () => {
  for (const n of [2, 3, 5, 7, 8, 9, 16]) {
    for (const lowerWinsFinal of [false, true]) {
      const e = event('double-elimination', n);
      const matches = playAll(e, generateMatches(e), m => lowerWinsFinal && m.stage === 'Grand final' ? [0, 1] : [1, 0]);
      const final = matches.find(m => m.stage === 'Grand final'), reset = matches.find(m => m.resetOf);
      assert.equal(reset.pendingReset, !lowerWinsFinal);
      assert.equal(reset.status, lowerWinsFinal ? 'complete' : 'scheduled');
      const decisive = lowerWinsFinal ? reset : final;
      const champion = decisive.scoreA > decisive.scoreB ? decisive.a : decisive.b;
      const losses = Object.fromEntries(e.teamIds.map(t => [t, 0]));
      for (const m of matches.filter(m => !m.autoBye && m.status === 'complete')) losses[m.scoreA > m.scoreB ? m.b : m.a]++;
      for (const id of e.teamIds) assert.equal(losses[id], id === champion ? (lowerWinsFinal ? 1 : 0) : 2, `${n} teams: losses of ${id}`);
    }
  }
});
test('changing an earlier result clears dependent matches while preserving unrelated scores', () => {
  const e = event('single-elimination', 8), matches = playAll(e, generateMatches(e));
  const first = matches[0], unrelated = matches[1];
  const changed = finish(e, matches, first.id, 0, 1);
  assert.equal(changed.find(m => m.id === unrelated.id).status, 'complete');
  const semi = changed.find(m => m.sourceA?.matchId === first.id);
  assert.equal(semi.a, first.b); assert.equal(semi.scoreA, null); assert.equal(semi.status, 'scheduled');
  const final = changed.find(m => m.label === 'Final');
  assert.equal(final.status, 'scheduled'); assert.equal(final.a, null);
});
test('clearing grand-final upset deactivates and clears conditional reset', () => {
  const e = event('double-elimination', 4);
  let matches = playAll(e, generateMatches(e), m => m.stage === 'Grand final' ? [0, 1] : [1, 0]);
  matches = finish(e, matches, matches.find(m => m.stage === 'Grand final').id, 1, 0);
  const reset = matches.find(m => m.resetOf);
  assert.equal(reset.pendingReset, true); assert.equal(reset.scoreA, null); assert.equal(reset.a, null);
});
test('Swiss rounds pair each team once, avoid rematches and distribute byes', () => {
  const e = event('swiss', 7, { swissRounds: 4 });
  let matches = generateMatches(e);
  const pairs = new Set(), byes = new Set();
  for (let r = 1; r <= 4; r++) {
    const current = matches.filter(m => m.round === r);
    const participants = current.flatMap(m => [m.a, m.b].filter(Boolean));
    assert.equal(new Set(participants).size, 7);
    assert.equal(participants.length, 7);
    const bye = current.find(m => m.autoBye).a;
    assert.equal(byes.has(bye), false); byes.add(bye);
    for (const m of current.filter(m => !m.autoBye)) {
      const key = [m.a, m.b].sort().join('|'); assert.equal(pairs.has(key), false); pairs.add(key);
    }
    matches = playAll(e, matches);
    if (r < 4) matches.push(...nextSwissRound(e, matches));
  }
  assert.throws(() => nextSwissRound(e, matches), /configured Swiss rounds/);
});
test('Swiss refuses a new round while a current game remains outstanding', () => {
  const e = event('swiss', 6);
  assert.throws(() => nextSwissRound(e, generateMatches(e)), /Complete every match/);
});
test('pool playoffs enforce completed results and produce A1-B2, B1-A2 plus bronze', () => {
  const e = event('pools', 7, { pools: { T1: 'A', T2: 'A', T3: 'A', T4: 'A', T5: 'B', T6: 'B', T7: 'B' } });
  let matches = generateMatches(e);
  assert.equal(matches.length, 9);
  assert.throws(() => createPlayoffs(e, matches), /Complete every pool/);
  // Lower-numbered team wins in each pool, making each ranking unambiguous.
  matches = playAll(e, matches, m => Number(m.a.slice(1)) < Number(m.b.slice(1)) ? [1, 0] : [0, 1]);
  const playoffs = createPlayoffs(e, matches);
  assert.equal(playoffs.length, 4);
  const semis = playoffs.filter(m => m.round === 1);
  assert.deepEqual([semis[0].a, semis[0].b], ['T1', 'T6']);
  assert.deepEqual([semis[1].a, semis[1].b], ['T5', 'T2']);
  const all = playAll(e, [...matches, ...playoffs]);
  assert.equal(all.find(m => m.stage === 'Bronze').status, 'complete');
  assert.throws(() => createPlayoffs(e, all), /already exist/);
});
test('unresolved qualifying ties must be adjudicated before playoff generation', () => {
  const e = event('pools', 6, { pools: { T1: 'A', T2: 'A', T3: 'A', T4: 'B', T5: 'B', T6: 'B' }, tiebreaks: ['wins'] });
  const matches = generateMatches(e).map(m => ({ ...m, scoreA: 0, scoreB: 0, status: 'complete' }));
  assert.throws(() => createPlayoffs(e, matches), /unresolved qualifying ties/);
  assert.equal(createPlayoffs({ ...e, tiebreaks: ['wins', 'seed'] }, matches).length, 4);
});
test('standings apply configurable ranking points, draws and ordered criteria', () => {
  const e = event('round-robin', 3, { winPoints: 3, tiebreaks: ['points', 'differential'] });
  const games = [completed(e, 'T1', 'T2', 3, 1), completed(e, 'T2', 'T3', 1, 1), completed(e, 'T3', 'T1', 2, 0)];
  const rows = standings(e, games);
  assert.deepEqual(rows.map(r => r.teamId), ['T3', 'T1', 'T2']);
  assert.deepEqual(rows.map(r => r.points), [4, 3, 1]);
  assert.equal(rows[0].draws, 1); assert.equal(rows[0].differential, 2);
});
test('basketball two-way ties use head-to-head and three-way ties use differential', () => {
  const e = event('round-robin', 3, { tieMode: 'basketball' });
  const games = [completed(e, 'T1', 'T2', 100, 90), completed(e, 'T2', 'T3', 100, 99), completed(e, 'T3', 'T1', 100, 99)];
  const rows = standings(e, games);
  assert.deepEqual(rows.map(r => r.teamId), ['T1', 'T3', 'T2']);
  // With exactly two teams and a points-first criterion, direct encounter settles equal overall points.
  const e2 = { ...e, tiebreaks: ['headToHead', 'differential'] };
  assert.equal(standings(e2, games, ['T1', 'T2'])[0].teamId, 'T1');
});
test('volleyball ranks by wins, match points, set ratio and rally point ratio', () => {
  const e = event('round-robin', 3, { tieMode: 'volleyball', tiebreaks: ['wins', 'points', 'setRatio', 'ratio', 'headToHead'] });
  const games = [completed(e, 'T1', 'T2', 2, 0, { pointsA: 50, pointsB: 30 }), completed(e, 'T2', 'T3', 2, 1, { pointsA: 65, pointsB: 61 }), completed(e, 'T3', 'T1', 2, 1, { pointsA: 65, pointsB: 63 })];
  const rows = standings(e, games);
  assert.deepEqual(rows.map(r => r.teamId), ['T1', 'T3', 'T2']);
  assert.deepEqual(rows.map(r => r.points), [4, 3, 2]);
  assert.equal(rows[0].for, 113);
  assert.equal(rows[0].setRatio, 1.5);
});
test('unresolved ties share rank and seed order is used only when explicitly configured', () => {
  const e = event('round-robin', 3, { tiebreaks: ['wins'] });
  const rows = standings(e, []);
  assert.ok(rows.every(r => r.rank === 1 && r.tied));
  const seeded = standings({ ...e, tiebreaks: ['wins', 'seed'] }, []);
  assert.deepEqual(seeded.map(r => r.rank), [1, 2, 3]);
  assert.ok(seeded.every(r => !r.tied));
});

test('only the championship uses finalBestOf in double elimination', () => {
  const e = event('double-elimination', 7, { bestOf: 3, finalBestOf: 5 });
  const matches = generateMatches(e);
  assert.ok(matches.filter(m => m.stage === 'Winners bracket').every(m => m.bestOf === 3));
  assert.ok(matches.filter(m => m.stage.startsWith('Grand final')).every(m => m.bestOf === 5));
});

test('volleyball close and clear result allocations are editable independently', () => {
  const e = event('round-robin', 3, { tieMode: 'volleyball', volleyballPoints: { clearWin: 5, closeWin: 4, closeLoss: 2, clearLoss: -1 }, tiebreaks: ['points'] });
  const games = [completed(e, 'T1', 'T2', 2, 0), completed(e, 'T2', 'T3', 2, 1)];
  const rows = Object.fromEntries(standings(e, games).map(r => [r.teamId, r]));
  assert.equal(rows.T1.points, 5); assert.equal(rows.T2.points, 3); assert.equal(rows.T3.points, 2);
  const disabled = Object.fromEntries(standings({ ...e, volleyballRankingPoints: false, winPoints: 7, lossPoints: -3 }, games).map(r => [r.teamId, r]));
  assert.equal(disabled.T1.points, 7); assert.equal(disabled.T2.points, 4); assert.equal(disabled.T3.points, -3);
});
test('disabling grand-final reset makes the first grand final decisive', () => {
  const e = event('double-elimination', 7, { grandFinalReset: false });
  const generated = generateMatches(e);
  assert.equal(generated.some(m => m.resetOf), false);
  const played = playAll(e, generated, m => m.stage === 'Grand final' ? [0, 1] : [1, 0]);
  assert.ok(played.every(m => m.status === 'complete'));
  const final = played.find(m => m.stage === 'Grand final');
  assert.equal(final.scoreB, 1);
});
test('generic Sonneborn–Berger weights opponents’ ranking points by win and draw fractions', () => {
  const e = event('round-robin', 4, { winPoints: 2, drawPoints: 1, tiebreaks: ['sonneborn'] });
  const games = [completed(e, 'T1', 'T2', 1, 0), completed(e, 'T1', 'T3', 1, 1), completed(e, 'T1', 'T4', 0, 1),
    completed(e, 'T2', 'T3', 1, 0), completed(e, 'T2', 'T4', 1, 0), completed(e, 'T3', 'T4', 1, 0)];
  // Final points: T1=3 T2=4 T3=3 T4=2. T1 SB = 4 + 0.5×3 = 5.5.
  const rows = standings(e, games), byId = Object.fromEntries(rows.map(r => [r.teamId, r]));
  assert.equal(byId.T1.sonneborn, 5.5);
  assert.equal(byId.T2.sonneborn, 5);
  assert.equal(byId.T3.sonneborn, 3.5);
  assert.equal(byId.T4.sonneborn, 3);
  assert.deepEqual(rows.map(r => r.teamId), ['T1', 'T2', 'T3', 'T4']);
});
test('multiple pools and non-power-of-two playoff fields produce complete valid brackets', () => {
  const e = event('pools', 9, { poolCount: 3, qualifiers: 1, tiebreaks: ['wins', 'differential', 'seed'] });
  const groups = playAll(e, generateMatches(e), m => Number(m.a.slice(1)) < Number(m.b.slice(1)) ? [1, 0] : [0, 1]);
  assert.equal(groups.length, 9);
  const bracket = createPlayoffs(e, groups);
  const results = playAll(e, [...groups, ...bracket]);
  assert.ok(results.every(m => m.status === 'complete'));
  assert.equal(results.find(m => m.stage === 'Playoffs' && m.label === 'Final').a, 'T1');
});
test('progression also works when imported fixtures are in reverse display order', () => {
  const e = event('single-elimination', 7);
  let games = generateMatches(e).reverse();
  games = playAll(e, games);
  assert.ok(games.every(m => m.status === 'complete'));
  const final = games.find(m => m.label === 'Final');
  assert.equal(final.a, 'T1');
});

test('official winner settles equal scores without changing scores and records a win rather than a draw', () => {
  const e = event('single-elimination', 4);
  let games = generateMatches(e);
  const first = games[0];
  games = resolveMatches(e, games.map(m => m.id === first.id ? { ...m, status: 'complete', scoreA: 2, scoreB: 2, winnerId: m.b } : m));
  const final = games.find(m => m.label === 'Final');
  assert.equal(final.a, first.b);
  assert.equal(games[0].scoreA, 2); assert.equal(games[0].scoreB, 2);
  const rows = Object.fromEntries(standings(e, games).map(r => [r.teamId, r]));
  assert.equal(rows[first.b].wins, 1); assert.equal(rows[first.b].points, 2); assert.equal(rows[first.b].draws, 0);
  assert.equal(rows[first.a].losses, 1); assert.equal(rows[first.a].draws, 0);
});
test('upstream participant changes clear dependent official decisions and reset results', () => {
  const e = event('single-elimination', 4);
  let games = playAll(e, generateMatches(e));
  const first = games[0], final = games.find(m => m.label === 'Final');
  games = resolveMatches(e, games.map(m => m.id === final.id ? { ...m, scoreA: 1, scoreB: 1, winnerId: m.a } : m));
  assert.equal(games.find(m => m.id === final.id).winnerId, final.a);
  games = resolveMatches(e, games.map(m => m.id === first.id ? { ...m, scoreA: 2, scoreB: 2, winnerId: m.b } : m));
  const changedFinal = games.find(m => m.id === final.id);
  assert.equal(changedFinal.a, first.b); assert.equal(changedFinal.winnerId, null);
  assert.equal(changedFinal.status, 'scheduled'); assert.equal(changedFinal.scoreA, null);
});
test('official winner override ignores unrelated IDs and never reverses an unequal result', () => {
  const e = event('single-elimination', 4);
  let games = generateMatches(e), first = games[0];
  games = resolveMatches(e, games.map(m => m.id === first.id ? { ...m, status: 'complete', scoreA: 1, scoreB: 1, winnerId: 'other-team' } : m));
  assert.equal(games.find(m => m.label === 'Final').a, null);
  games = resolveMatches(e, games.map(m => m.id === first.id ? { ...m, scoreA: 2, scoreB: 1, winnerId: m.b } : m));
  assert.equal(games.find(m => m.label === 'Final').a, first.a);
});
test('generic Sonneborn–Berger treats an officially decided tie as a win/loss', () => {
  const e = event('round-robin', 3, { tiebreaks: ['sonneborn'] });
  const games = [completed(e, 'T1', 'T2', 1, 1, { winnerId: 'T1' }), completed(e, 'T2', 'T3', 1, 0)];
  const rows = Object.fromEntries(standings(e, games).map(r => [r.teamId, r]));
  assert.equal(rows.T1.sonneborn, 2); assert.equal(rows.T2.sonneborn, 0);
});

test('official grand-final tie decision activates the reset and later clears its official winner', () => {
  const e = event('double-elimination', 4);
  let games = playAll(e, generateMatches(e));
  const grandFinal = games.find(m => m.stage === 'Grand final');
  games = resolveMatches(e, games.map(m => m.id === grandFinal.id ? { ...m, scoreA: 2, scoreB: 2, winnerId: m.b } : m));
  let reset = games.find(m => m.resetOf);
  assert.equal(reset.pendingReset, false); assert.equal(reset.a, grandFinal.a); assert.equal(reset.b, grandFinal.b);
  games = resolveMatches(e, games.map(m => m.id === reset.id ? { ...m, status: 'complete', scoreA: 1, scoreB: 1, winnerId: m.a } : m));
  assert.equal(games.find(m => m.resetOf).winnerId, reset.a);
  games = resolveMatches(e, games.map(m => m.id === grandFinal.id ? { ...m, winnerId: m.a } : m));
  reset = games.find(m => m.resetOf);
  assert.equal(reset.pendingReset, true); assert.equal(reset.winnerId, null); assert.equal(reset.scoreA, null);
});
