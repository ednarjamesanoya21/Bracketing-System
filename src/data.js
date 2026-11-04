/**
 * Reference: PALAKASAN 2026 SPODA GUIDELINES.docx supplied by the user.
 * College names and competition rules are reference data. Colors and the pool
 * allocation are editable application defaults, not an official draw.
 */
export function createInitialState() {
  const teams = [
    { id: 'cass', code: 'CASS', name: 'College of Arts and Social Sciences', color: '#8b5cf6' },
    { id: 'ceba', code: 'CEBA', name: 'College of Economics, Business, and Accountancy', color: '#eab308' },
    { id: 'ccs', code: 'CCS', name: 'College of Computer Studies', color: '#3b82f6' },
    { id: 'ced-ids', code: 'CED-IDS', name: 'College of Education – Integrated Developmental School', color: '#f97316' },
    { id: 'coe', code: 'COE', name: 'College of Engineering', color: '#ef4444' },
    { id: 'chs', code: 'CHS', name: 'College of Health Sciences', color: '#10b981' },
    { id: 'csm', code: 'CSM', name: 'College of Science and Mathematics', color: '#ec4899' },
  ];
  const teamIds = teams.map(team => team.id);
  const provisionalPools = Object.fromEntries(teamIds.map((id, index) => [id, index % 2 ? 'B' : 'A']));
  const events = [];
  const reference = 'PALAKASAN 2026 SPODA Guidelines';
  const add = (id, name, category, options = {}) => {
    events.push({
      id, name, category, format: 'pools', teamIds: [...teamIds],
      pools: { ...provisionalPools }, poolCount: 2, qualifiers: 2,
      bronze: true, bestOf: 1, finalBestOf: 1, swissRounds: 5,
      allowDraw: false, winPoints: 1, drawPoints: 0, lossPoints: 0,
      tiebreaks: ['wins', 'headToHead', 'differential', 'pointsFor'],
      tieMode: 'standard', venue: '', notes: '',
      sourceNote: `${reference}. Pool assignment is provisional; colors are editable display defaults.`,
      ...options,
    });
  };

  for (const gender of ['Men', 'Women']) {
    const suffix = gender.toLowerCase();
    add(`basketball-${suffix}`, 'Basketball', gender, {
      tieMode: 'basketball',
      tiebreaks: ['wins', 'headToHead', 'differential', 'ratio', 'pointsFor'],
      notes: 'Two pools play a single round robin. Top two in each pool advance to crossover semifinals (A1–B2, B1–A2), then a final and bronze match. Separate the previous champion and runner-up when editing pools. Two-team tie: head-to-head. Three-way tie: point differential, points ratio, total points scored. Match overtime follows FIBA rules.',
    });
    add(`volleyball-${suffix}`, 'Volleyball', gender, {
      bestOf: 3, finalBestOf: 5, tieMode: 'volleyball',
      tiebreaks: ['wins', 'points', 'setRatio', 'ratio', 'headToHead'],
      notes: 'Two pools, single round robin; top two cross over, then final and bronze match. Ranking: victories, ranking points, set ratio, points ratio; then head-to-head for two teams, or a tied-team mini-table for three or more. Preliminary sets: 25/25/15; crossover and semifinal deciding sets to 25; final best of five, deciding set to 15. Set-level points and mini-table recalc require official review. Ranking-point allocation is not specified in the document; configure it with the tournament officials.',
      sourceNote: `${reference}, Volleyball. Ranking-point values below are editable defaults, not a quoted official allocation. Pool draw is provisional; the prose and example table differ on which pool has four teams.`,
    });
    add(`futsal-${suffix}`, 'Futsal', gender, {
      allowDraw: true, winPoints: 3, drawPoints: 1,
      tiebreaks: ['points', 'differential', 'pointsFor', 'headToHead'],
      notes: 'The events overview specifies pooling with a single round robin. Match duration: two 15-minute periods of actual playing time. Advancement, league-point allocation, match draws and league tiebreak rules are not specified; the current top-two crossover, 3/1/0 points and tiebreak order are editable proposals for officials to confirm.',
      sourceNote: `${reference}, events overview and Futsal. Only pooling/single round robin is specified. Advancement and ranking settings are provisional app defaults, as is the pool draw.`,
    });
    add(`badminton-${suffix}`, 'Badminton', gender, {
      format: 'double-elimination', bestOf: 3, finalBestOf: 3,
      notes: 'College team tie: singles, doubles, deciding singles (Singles B). A singles player cannot also play doubles. Individual matches: best of three sets to 21, win by two at 20-all, capped at 30. The overview specifies double elimination. This app records the overall college tie; roster eligibility and individual rubber/set scoring require an official score sheet. Grand-final reset is an editable tournament setting; the document does not specify it.',
      sourceNote: `${reference}, overview and Badminton. Double elimination is explicit; grand-final reset is unspecified.`,
    });
    add(`table-tennis-${suffix}`, 'Table Tennis', gender, {
      format: 'double-elimination', bestOf: 3, finalBestOf: 3,
      notes: 'College team tie sequence: singles, doubles, deciding singles using a doubles player. Individual games to 11, win by two. Preliminary matches best of three sets; championship best of five. This app records the overall college result; distinguish team rubbers from individual sets on the official score sheet. The app records best-of-three college team ties; individual championship rubbers use best-of-five sets. The overview specifies double elimination; grand-final reset is unspecified.',
      sourceNote: `${reference}, overview and Table Tennis. The text uses game/set/match inconsistently; officials should confirm the distinction between team rubbers and individual sets.`,
    });
    for (const discipline of ['Standard', 'Rapid', 'Blitz']) {
      add(`chess-${discipline.toLowerCase()}-${suffix}`, 'Chess', `${gender} · ${discipline}`, {
        format: 'round-robin', allowDraw: true, winPoints: 2, drawPoints: 1,
        bronze: false,
        tiebreaks: ['points', 'pointsFor', 'headToHead', 'wins', 'sonneborn'],
        notes: 'Three-board college teams; seven scheduled rounds, with one bye for each of the seven colleges. Category ranking: match points (2/1/0), game points, Extended Direct Encounter for teams (EDE), wins, Sonneborn-Berger. Enter aggregate board-game points as the match score (0–3, including halves). Generic head-to-head is not a full EDE implementation; official EDE and team Sonneborn-Berger adjudication require review. Overall weights: Standard 50%, Rapid 35%, Blitz 15%; normalization is unspecified and overall weighting is not automatically applied. Overall ties use Standard, then Blitz, then Rapid category tiebreak results.',
        sourceNote: `${reference}, Chess. Named EDE/Sonneborn-Berger variants and overall normalization are not defined fully; this app provides a configurable working table, subject to arbiter review.`,
      });
    }
    add(`arnis-anyo-${suffix}`, 'Arnis', `${gender} · Open Weapon Anyo`, {
      format: 'points', bronze: false,
      tiebreaks: ['points'],
      notes: 'Open Weapon Non-Traditional, age 18+. Five judges score from 5 to 10 in 0.1 increments. Drop highest and lowest; average the remaining three; apply 0.5 deductions for applicable violations. Tie: average all five original scores, then repeat performance. The app calculates trimmed scores and deductions from the five judges’ scores. Repeat-performance adjudication remains an official decision. Performance lasts 1:20–2:00; order by draw lots.',
      sourceNote: `${reference}, Arnis Forms. The app computes the trimmed mean and deductions; judges approve scores and resolve persistent ties.`,
    });
    for (const weight of ['Featherweight', 'Middleweight']) {
      const limit = gender === 'Men'
        ? (weight === 'Featherweight' ? '-54 kg' : '-78 kg')
        : (weight === 'Featherweight' ? '-51 kg' : '-73 kg');
      add(`arnis-${weight.toLowerCase()}-${suffix}`, 'Arnis', `${gender} · ${weight} (${limit})`, {
        format: 'single-elimination',
        notes: 'Padded Stick, age 18+, draw lots for pairings. One two-minute running round; one hit, one point. Tied score: the player who scored the first point wins by the Advantage Point principle. Record the official winner when scores are equal. The overview gives ±2 kg weight tolerance; eligibility must be verified by officials. Bronze playoff is an editable app default, not specified in the document.',
        sourceNote: `${reference}, Arnis Padded Stick. Single elimination and first-point advantage are explicit; bronze playoff policy is unspecified.`,
      });
    }
  }

  add('dancesports-latin', 'Dancesports', 'Mixed · Latin Ballroom', {
    format: 'skating', bronze: false, qualifiers: 3,
    tiebreaks: ['points'],
    notes: 'One male/female pair per college. Cha-Cha-Cha, Rumba and Jive in three 90-second preliminary rounds; top three advance to individual final performances with a dance chosen by draw. Official ranking uses the Skating System. Enter adjudicators’ final approved placements in this app; a numeric score sum is not a Skating System calculation. The document does not supply the complete skating algorithm or judge count. The phrase “top three pairs from each college” conflicts with one pair per college; top three overall is a provisional interpretation.',
    sourceNote: `${reference}, Dancesports. Official skating placements are entered manually. Top-three overall interpretation requires officials’ confirmation.`,
  });

  for (const [id, title, mobile] of [
    ['mlbb', 'Mobile Legends: Bang Bang', true],
    ['dota2', 'DOTA 2', false],
    ['valorant', 'Valorant', false],
  ]) {
    add(`esports-${id}`, 'Esports', title, {
      format: 'round-robin', poolCount: 1, qualifiers: 4,
      bronze: false, bestOf: 1, finalBestOf: 5,
      tiebreaks: ['wins', 'headToHead'],
      notes: `Round-robin group stage, best of one; top four advance to double-elimination playoffs with officials’ random-shuffle seeding. Create the playoff stage after approving group standings. ${mobile ? 'Mobile quarterfinals best of three' : 'PC quarterfinals best of one'}; semifinals best of three; final best of five. Two-team tie: head-to-head; multiple-team tie: tied-team head-to-head results, then average duration of victories (faster wins rank higher). Victory-duration tiebreak and playoff shuffle require official review; duration is not collected in the score form. Grand-final reset is not specified. Forfeits use the minimum winning series score.`,
      sourceNote: `${reference}, Esports Structure. Default event is the BO1 group stage; playoffs are a separate double-elimination stage. Series lengths vary by round and must be confirmed in playoff settings.`,
    });
  }

  return {
    version: 1, teams, events, matches: [],
    settings: { title: 'PALAKASAN 2026', organizer: 'KASAMA · SPORTS DEVELOPMENT AFFAIRS' },
    activity: [],
  };
}
