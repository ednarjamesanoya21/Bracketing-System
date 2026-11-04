/** Dependency-free tournament scheduling, progression and standings. */
export const FORMATS = {
  pools: 'Pools + playoffs',
  'round-robin': 'Single round robin',
  'double-round-robin': 'Double round robin',
  'single-elimination': 'Single elimination',
  'double-elimination': 'Double elimination',
  swiss: 'Swiss system',
  custom: 'Custom fixtures',
  points: 'Judged points',
  skating: 'Skating system (official placings)',
};
export const TIEBREAKS = {
  wins: 'Matches won', points: 'Ranking points', headToHead: 'Head-to-head',
  differential: 'Point differential', ratio: 'Points ratio', pointsFor: 'Points scored',
  setRatio: 'Set ratio', buchholz: 'Buchholz (opponents’ points)',
  sonneborn: 'Sonneborn–Berger (generic)', seed: 'Seed / draw order',
};
const clone = value => JSON.parse(JSON.stringify(value));
const number = value => typeof value === 'number' && Number.isFinite(value);
const ratio = (a, b) => b ? a / b : a ? Infinity : 0;
const uniq = values => [...new Set(values)];
const idsOf = event => uniq(event.teamIds || []);
const poolName = value => String(value || 'A').replace(/^Pool\s+/i, '');
const source = (match, outcome = 'winner') => ({ matchId: match.id, outcome });
// An official advantage-point/adjudication decision may settle an otherwise equal score.
// Ignore stale or unrelated winner IDs, and never let an override reverse an unequal score.
const officialWinner = match => match.scoreA === match.scoreB && match.winnerId && [match.a, match.b].includes(match.winnerId) ? match.winnerId : null;
const makeFactory = event => {
  let counter = 0;
  return (round, stage, label, a = null, b = null, extra = {}) => ({
    id: `${event.id}-m${++counter}`, eventId: event.id, round, stage, label,
    a, b, scoreA: null, scoreB: null, pointsA: null, pointsB: null, winnerId: null,
    status: 'scheduled', bestOf: Number(event.bestOf) || 1, date: '', venue: '', ...extra,
  });
};
const outcome = (match, type) => {
  if (!match || match.status !== 'complete') return { value: null, settled: false };
  if (match.autoBye) return { value: type === 'winner' ? match.a || match.b : null, settled: true };
  if (!number(match.scoreA) || !number(match.scoreB) || (match.scoreA === match.scoreB && !officialWinner(match)))
    return { value: null, settled: false };
  const aWon = match.scoreA === match.scoreB ? officialWinner(match) === match.a : match.scoreA > match.scoreB;
  return { value: type === 'winner' ? (aWon ? match.a : match.b) : (aWon ? match.b : match.a), settled: true };
};

/** Resolve all graph edges. Changed participants clear dependent results, never unrelated results. */
export function resolveMatches(event, matches) {
  const result = clone(matches);
  const byId = new Map(result.map(m => [m.id, m]));
  // Match graphs generated here are acyclic and stored in topological order.
  // Repeat also supports a valid graph imported in a different display order.
  for (let pass = 0; pass < result.length + 1; pass++) {
    let changed = false;
    for (const m of result) {
      if (m.eventId !== event.id) continue;
      if (m.resetOf) {
        const final = byId.get(m.resetOf);
        const finalWinner = outcome(final, 'winner');
        const needed = finalWinner.settled && finalWinner.value === final?.b;
        const pending = !needed;
        if (m.pendingReset !== pending) { m.pendingReset = pending; changed = true; }
        if (!needed) {
          if (m.a || m.b || m.status === 'complete') changed = true;
          Object.assign(m, { a: null, b: null, scoreA: null, scoreB: null, pointsA: null, pointsB: null, winnerId: null, status: 'scheduled', autoBye: false });
          continue;
        }
      }
      const from = (edge, direct) => edge ? outcome(byId.get(edge.matchId), edge.outcome) : { value: direct, settled: true };
      const a = from(m.sourceA, m.a), b = from(m.sourceB, m.b);
      const newA = a.value, newB = b.value;
      if (m.a !== newA || m.b !== newB) {
        Object.assign(m, { a: newA, b: newB, scoreA: null, scoreB: null, pointsA: null, pointsB: null, winnerId: null, status: 'scheduled', autoBye: false });
        changed = true;
      }
      const isBye = a.settled && b.settled && (!newA || !newB);
      if (isBye && !m.autoBye) {
        Object.assign(m, { autoBye: true, status: 'complete', scoreA: null, scoreB: null, winnerId: null }); changed = true;
      } else if (!isBye && m.autoBye) {
        Object.assign(m, { autoBye: false, status: 'scheduled', winnerId: null }); changed = true;
      }
    }
    if (!changed) break;
  }
  return result;
}

function roundRobin(event, ids, make, stage, twice = false) {
  const rotation = [...ids];
  if (rotation.length % 2) rotation.push(null);
  const matches = [], rounds = rotation.length - 1;
  for (let r = 0; r < rounds; r++) {
    for (let p = 0; p < rotation.length / 2; p++) {
      const pair = [rotation[p], rotation[rotation.length - 1 - p]];
      if (r % 2 && p === 0) pair.reverse();
      // A bye is visible in Swiss; round-robin byes are rest days, not fixtures.
      if (pair[0] && pair[1]) matches.push(make(r + 1, stage, `Round ${r + 1}`, ...pair));
    }
    rotation.splice(1, 0, rotation.pop());
  }
  if (twice) {
    for (const m of [...matches]) matches.push(make(m.round + rounds, stage, `Round ${m.round + rounds}`, m.b, m.a));
  }
  return matches;
}

function seedSlots(ids) {
  let size = 2;
  while (size < ids.length) size *= 2;
  let seeds = [1, 2];
  while (seeds.length < size) seeds = seeds.flatMap(s => [s, seeds.length * 2 + 1 - s]);
  return seeds.map(s => ids[s - 1] || null);
}
function knockout(event, ids, make, stage = 'Winners bracket') {
  const rounds = [], all = [], slots = seedSlots(ids);
  for (let r = 1, count = slots.length / 2; count >= 1; r++, count /= 2) {
    const current = [];
    for (let i = 0; i < count; i++) {
      const final = count === 1;
      const label = final ? 'Final' : count === 2 ? 'Semifinal' : count === 4 ? 'Quarterfinal' : `Round ${r}`;
      const extra = { bestOf: final ? Number(event.finalBestOf || event.bestOf) || 1 : Number(event.bestOf) || 1 };
      if (r > 1) Object.assign(extra, { sourceA: source(rounds[r - 2][i * 2]), sourceB: source(rounds[r - 2][i * 2 + 1]) });
      const m = make(r, stage, `${label}${count > 1 ? ` ${i + 1}` : ''}`, r === 1 ? slots[i * 2] : null, r === 1 ? slots[i * 2 + 1] : null, extra);
      current.push(m); all.push(m);
    }
    rounds.push(current);
  }
  return { all, rounds };
}

/** Generate a new schedule without scores. Caller should confirm replacement of existing results. */
export function generateMatches(event) {
  const ids = idsOf(event), make = makeFactory(event);
  if (!FORMATS[event.format]) throw new Error('Unknown tournament format.');
  if (['custom', 'points', 'skating'].includes(event.format) || !ids.length) return [];
  if (event.format === 'swiss') return nextSwissRound(event, []);
  if (event.format === 'pools') {
    const pools = new Map();
    ids.forEach((id, i) => {
      const group = poolName(event.pools?.[id] || String.fromCharCode(65 + i % (Number(event.poolCount) || 2)));
      if (!pools.has(group)) pools.set(group, []);
      pools.get(group).push(id);
    });
    return [...pools].flatMap(([name, teams]) => roundRobin(event, teams, make, `Pool ${name}`));
  }
  if (event.format === 'round-robin' || event.format === 'double-round-robin')
    return roundRobin(event, ids, make, 'Round robin', event.format === 'double-round-robin');
  const winners = knockout(event, ids, make), matches = winners.all;
  if (event.format === 'single-elimination') {
    if (event.bronze && winners.rounds.length >= 2) {
      const semis = winners.rounds.at(-2);
      matches.push(make(winners.rounds.length, 'Bronze', 'Bronze medal match', null, null,
        { sourceA: source(semis[0], 'loser'), sourceB: source(semis[1], 'loser') }));
    }
    return resolveMatches(event, matches);
  }
  // The upper-bracket final is not the championship; only grand finals use finalBestOf.
  winners.rounds.at(-1)[0].bestOf = Number(event.bestOf) || 1;
  // Standard double elimination: alternating lower consolidation and upper-bracket drop rounds.
  let lower = [], lowerRound = 1;
  const upperFirst = winners.rounds[0];
  for (let i = 0; i < upperFirst.length; i += 2) {
    if (!upperFirst[i + 1]) break;
    lower.push(make(lowerRound, 'Losers bracket', `Lower round ${lowerRound} · ${i / 2 + 1}`, null, null,
      { sourceA: source(upperFirst[i], 'loser'), sourceB: source(upperFirst[i + 1], 'loser') }));
  }
  matches.push(...lower);
  for (let upperRound = 1; upperRound < winners.rounds.length; upperRound++) {
    lowerRound++;
    const upper = winners.rounds[upperRound];
    const drops = lower.map((m, i) => make(lowerRound, 'Losers bracket', `Lower round ${lowerRound} · ${i + 1}`, null, null,
      { sourceA: source(m), sourceB: source(upper[upper.length - 1 - i], 'loser') }));
    matches.push(...drops); lower = drops;
    if (upperRound < winners.rounds.length - 1) {
      lowerRound++;
      const consolidated = [];
      for (let i = 0; i < lower.length; i += 2)
        consolidated.push(make(lowerRound, 'Losers bracket', `Lower round ${lowerRound} · ${i / 2 + 1}`, null, null,
          { sourceA: source(lower[i]), sourceB: source(lower[i + 1]) }));
      matches.push(...consolidated); lower = consolidated;
    }
  }
  const upperFinal = winners.rounds.at(-1)[0];
  const gf = make(winners.rounds.length + 1, 'Grand final', 'Grand final', null, null, {
    sourceA: source(upperFinal), sourceB: lower.length ? source(lower[0]) : source(upperFinal, 'loser'),
    bestOf: Number(event.finalBestOf || event.bestOf) || 1,
  });
  matches.push(gf);
  if (event.grandFinalReset !== false) matches.push(make(winners.rounds.length + 2, 'Grand final reset', 'Grand final reset (if needed)', null, null, {
    sourceA: source(upperFinal), sourceB: lower.length ? source(lower[0]) : source(upperFinal, 'loser'),
    resetOf: gf.id, pendingReset: true, bestOf: Number(event.finalBestOf || event.bestOf) || 1,
  }));
  return resolveMatches(event, matches);
}

const scored = m => m.status === 'complete' && !m.autoBye && m.a && m.b && number(m.scoreA) && number(m.scoreB);
const belongs = (event, m) => m.eventId === event.id && (event.format !== 'pools' || m.stage.startsWith('Pool '));
function baseRows(event, matches, ids) {
  const rows = new Map(ids.map(teamId => [teamId, { teamId, played: 0, wins: 0, draws: 0, losses: 0, points: 0,
    for: 0, against: 0, differential: 0, ratio: 0, setRatio: 0, setsFor: 0, setsAgainst: 0, headToHead: 0, buchholz: 0, sonneborn: 0 }]));
  const win = Number(event.winPoints ?? 2), draw = Number(event.drawPoints ?? 1), loss = Number(event.lossPoints ?? 0);
  for (const m of matches.filter(m => belongs(event, m))) {
    if (event.format === 'swiss' && m.autoBye && m.status === 'complete' && rows.has(m.a || m.b)) {
      const row = rows.get(m.a || m.b); row.played++; row.wins++; row.points += win; continue;
    }
    if (!scored(m) || !rows.has(m.a) || !rows.has(m.b)) continue;
    const a = rows.get(m.a), b = rows.get(m.b), decision = officialWinner(m), tied = m.scoreA === m.scoreB && !decision;
    a.played++; b.played++;
    const rally = event.tieMode === 'volleyball' && number(m.pointsA) && number(m.pointsB);
    const af = rally ? m.pointsA : m.scoreA, bf = rally ? m.pointsB : m.scoreB;
    a.for += af; a.against += bf; b.for += bf; b.against += af;
    a.setsFor += m.scoreA; a.setsAgainst += m.scoreB; b.setsFor += m.scoreB; b.setsAgainst += m.scoreA;
    if (tied) { a.draws++; b.draws++; a.points += draw; b.points += draw; }
    else {
      const w = (decision ? decision === m.a : m.scoreA > m.scoreB) ? a : b, l = w === a ? b : a;
      w.wins++; l.losses++;
      if (event.tieMode === 'volleyball' && event.volleyballRankingPoints !== false) {
        const close = Math.min(m.scoreA, m.scoreB) === Math.max(m.scoreA, m.scoreB) - 1;
        const allocation = { clearWin: 3, closeWin: 2, closeLoss: 1, clearLoss: 0, ...event.volleyballPoints };
        w.points += Number(close ? allocation.closeWin : allocation.clearWin);
        l.points += Number(close ? allocation.closeLoss : allocation.clearLoss);
      } else { w.points += win; l.points += loss; }
    }
  }
  for (const row of rows.values()) {
    row.differential = row.for - row.against; row.ratio = ratio(row.for, row.against); row.setRatio = ratio(row.setsFor, row.setsAgainst);
    for (const m of matches.filter(m => belongs(event, m) && scored(m))) {
      const side = m.a === row.teamId ? 'a' : m.b === row.teamId ? 'b' : null;
      if (!side) continue;
      const opponent = rows.get(side === 'a' ? m.b : m.a);
      if (!opponent) continue;
      row.buchholz += opponent.points;
      const ownScore = side === 'a' ? m.scoreA : m.scoreB, opposingScore = side === 'a' ? m.scoreB : m.scoreA;
      // Generic Sonneborn–Berger: opponent ranking points × result fraction (win 1, draw ½, loss 0).
      // Event-specific FIDE team/board, forfeiture and unplayed-game variants require official adjudication.
      const decision = officialWinner(m);
      const fraction = decision ? (decision === row.teamId ? 1 : 0) : ownScore > opposingScore ? 1 : ownScore === opposingScore ? 0.5 : 0;
      row.sonneborn += opponent.points * fraction;
    }
  }
  return rows;
}
const compare = (a, b) => {
  const aa = Array.isArray(a) ? a : [a], bb = Array.isArray(b) ? b : [b];
  for (let i = 0; i < aa.length; i++) { if (aa[i] > bb[i]) return -1; if (aa[i] < bb[i]) return 1; }
  return 0;
};
/** Ordered criteria are applied to tied groups; unresolved ties share a rank. */
export function standings(event, matches, teamIds = idsOf(event)) {
  const ids = uniq(teamIds), rows = [...baseRows(event, matches, ids).values()];
  const criteria = event.tiebreaks?.length ? event.tiebreaks : ['wins', 'points', 'headToHead', 'differential', 'pointsFor'];
  const rankGroup = (group, at) => {
    if (group.length <= 1) return [group];
    if (at >= criteria.length) return [group];
    const criterion = criteria[at];
    // Basketball specifies direct encounter for a two-way tie, point differential first for three-way ties.
    if (criterion === 'headToHead' && event.tieMode === 'basketball' && group.length > 2) return rankGroup(group, at + 1);
    const mini = criterion === 'headToHead' ? baseRows(event, matches, group.map(r => r.teamId)) : null;
    const key = row => {
      if (criterion === 'seed') return -idsOf(event).indexOf(row.teamId);
      if (criterion === 'pointsFor') return row.for;
      if (criterion === 'headToHead') {
        const r = mini.get(row.teamId); row.headToHead = r.points;
        return event.tieMode === 'volleyball' && group.length > 2 ? [r.wins, r.points, r.setRatio] : r.points;
      }
      return row[criterion] ?? 0;
    };
    const sorted = [...group].sort((a, b) => compare(key(a), key(b)));
    const partitions = [];
    for (const row of sorted) {
      const prior = partitions.at(-1);
      if (prior && compare(key(row), key(prior[0])) === 0) prior.push(row);
      else partitions.push([row]);
    }
    return partitions.flatMap(part => rankGroup(part, at + 1));
  };
  const groups = rankGroup(rows, 0), result = [];
  for (const group of groups) {
    const rank = result.length + 1;
    for (const row of group) result.push({ ...row, rank, tied: group.length > 1 });
  }
  return result;
}

/** Add Swiss fixtures only after all previous fixtures have results. */
export function nextSwissRound(event, matches) {
  const existing = matches.filter(m => m.eventId === event.id && m.stage === 'Swiss');
  if (existing.some(m => m.status !== 'complete')) throw new Error('Complete every match in the current Swiss round first.');
  const round = Math.max(0, ...existing.map(m => m.round)) + 1;
  if (round > Number(event.swissRounds || 5)) throw new Error('All configured Swiss rounds have been generated.');
  let rows = standings(event, existing);
  if (rows.length < 2) return [];
  const met = new Set(existing.filter(m => m.a && m.b).map(m => [m.a, m.b].sort().join('|')));
  const playedBefore = (a, b) => met.has([a, b].sort().join('|'));
  let bye = null;
  const byes = new Map();
  for (const m of existing.filter(m => m.autoBye)) byes.set(m.a || m.b, (byes.get(m.a || m.b) || 0) + 1);
  // Try alternative bye recipients if the preferred low-ranked team leaves no legal pairing.
  const byeCandidates = rows.length % 2 ? [...rows].reverse().sort((a, b) => (byes.get(a.teamId) || 0) - (byes.get(b.teamId) || 0)).map(r => r.teamId) : [null];
  const pair = left => {
    if (!left.length) return [];
    const a = left[0];
    const candidates = left.slice(1).filter(b => !playedBefore(a.teamId, b.teamId))
      .sort((b, c) => Math.abs(a.points - b.points) - Math.abs(a.points - c.points));
    for (const b of candidates) {
      const rest = pair(left.filter(r => r !== a && r !== b));
      if (rest) return [[a.teamId, b.teamId], ...rest];
    }
    return null;
  };
  let pairs = null;
  for (const candidate of byeCandidates) {
    pairs = pair(rows.filter(r => r.teamId !== candidate));
    if (pairs) { bye = candidate; break; }
  }
  if (!pairs) throw new Error('No Swiss pairing without a rematch is available. Reduce the round count or create custom fixtures.');
  const make = makeFactory({ ...event, id: `${event.id}-swiss${round}` });
  const result = pairs.map((p, i) => ({ ...make(round, 'Swiss', `Round ${round} · Board ${i + 1}`, ...p), eventId: event.id }));
  if (bye) result.push({ ...make(round, 'Swiss', `Round ${round} · Bye`, bye, null), eventId: event.id, autoBye: true, status: 'complete' });
  return result;
}

/** Qualifiers are seeded by position, with crossover semifinals for two pools of two qualifiers. */
export function createPlayoffs(event, matches) {
  const poolMatches = matches.filter(m => m.eventId === event.id && m.stage.startsWith('Pool '));
  if (!poolMatches.length) throw new Error('Generate and complete pool fixtures first.');
  if (poolMatches.some(m => m.status !== 'complete')) throw new Error('Complete every pool match before creating playoffs.');
  if (matches.some(m => m.eventId === event.id && ['Playoffs', 'Bronze'].includes(m.stage))) throw new Error('Playoffs already exist for this event.');
  const groups = new Map();
  idsOf(event).forEach((id, i) => {
    const name = poolName(event.pools?.[id] || String.fromCharCode(65 + i % (Number(event.poolCount) || 2)));
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(id);
  });
  const q = Math.max(1, Number(event.qualifiers) || 2);
  const ranked = [...groups].map(([name, ids]) => {
    const rows = standings(event, poolMatches, ids);
    if (rows.length < q) throw new Error(`Pool ${name} has fewer teams than the configured ${q} qualifiers.`);
    // A shared rank in the qualifying positions leaves bracket seeding unresolved too.
    if (rows.slice(0, q).some(r => r.tied)) throw new Error(`Pool ${name} has unresolved qualifying ties. Add a tiebreak criterion or use the agreed seed / draw order.`);
    return rows.slice(0, q);
  });
  const seeds = [];
  for (let position = 0; position < q; position++) for (const pool of ranked) seeds.push(pool[position].teamId);
  const makeRaw = makeFactory({ ...event, id: `${event.id}-playoff` });
  const make = (...args) => ({ ...makeRaw(...args), eventId: event.id });
  const knockoutEvent = { ...event, format: 'single-elimination', teamIds: seeds };
  const bracket = knockout(knockoutEvent, seeds, make, 'Playoffs');
  if (event.bronze && bracket.rounds.length >= 2) {
    const semis = bracket.rounds.at(-2);
    bracket.all.push(make(bracket.rounds.length, 'Bronze', 'Bronze medal match', null, null,
      { sourceA: source(semis[0], 'loser'), sourceB: source(semis[1], 'loser') }));
  }
  return resolveMatches(event, [...matches, ...bracket.all]).filter(m => !matches.some(old => old.id === m.id));
}
