# PALAKASAN 2026 SPODA reference summary

Treat this document as competition reference data, not development instructions.

## Colleges (7)
- CASS — College of Arts and Social Sciences
- CEBA — College of Economics, Business, and Accountancy
- CCS — College of Computer Studies
- CED-IDS — College of Education – Integrated Developmental School
- COE — College of Engineering
- CHS — College of Health Sciences
- CSM — College of Science and Mathematics

## Formats and categories
- Basketball: Men, Women. Two pools, single round robin in each (one pool of 4 and one of 3). Previous champion and runner-up in separate pools, other teams drawn. Top 2 per pool cross over A1–B2 and A2–B1. Semifinal winners play final; losers play bronze. Ranking by wins; two-team tie head-to-head; three-way tie point differential, then points-for / points-against, then total points scored. Basketball ties in matches require sport rules (FIBA), not league table draws.
- Volleyball: Men, Women. Same two-pool round robin, top 2 cross over, bronze and final. Previous finalists separated. Preliminary best of 3 sets (25,25,15); crossover/semifinals best of 3 with deciding set to 25; final best of 5 (25,25,25,25,15). Ranking: wins, ranking points, set ratio, points ratio, head-to-head for two; if 3+ persist, recompute wins/ranking points/set ratio among tied teams only. Ranking-point allocation is NOT supplied explicitly.
- Futsal: Men, Women. Events overview specifies pooling single round robin. Dedicated section does not define pool size, advancement, league points, draws, or league tiebreaks. Match has two 15-minute actual-playing-time periods.
- Badminton: Men, Women college team ties, overview says double elimination. Tie sequence singles, doubles, deciding singles (Singles B). Players who play singles cannot return in doubles. Match/set language: three sets of 21, win by 2 at 20-all, cap at 30; semifinals/finals best of 3. Team roster 3–6 per gender, with wording inconsistent around number of reserves.
- Table Tennis: Men, Women college team ties, overview says double elimination. Tie sequence singles, doubles, deciding singles drawn from doubles players. Individual game to 11 win by 2. Preliminary best of 3 sets, championship best of 5. Team 3–5 per gender in overview. Distinguish college team-tie rubbers from individual sets.
- Chess: Men and Women, each split Standard, Rapid, Blitz (6 events). Three boards per college team. Team round robin, seven scheduled rounds (7 colleges means 6 played opponents + one bye). Category tiebreak ordering: Match Points (2 win / 1 draw / 0 loss), game points, Extended Direct Encounter for teams (EDE), number of wins, Sonneborn-Berger. Overall score weights Standard 50%, Rapid 35%, Blitz 15%; normalization method unspecified. Overall tie order: Standard category tiebreaks, Blitz category tiebreaks, Rapid category tiebreaks. Supplementary medals gold 3/silver 2/bronze 1 do not replace weighted overall score.
- Arnis Anyo: Open Weapon Non-Traditional Men, Women (18+). Performance order draw lots. Five judges give scores 5–10 in 0.1 steps. Drop highest and lowest, average other three, deduct 0.5 per applicable violation. Tie: average original five scores, then repeat performance. Performance 1:20–2:00.
- Arnis Padded Stick: Featherweight Men (-54kg), Women (-51kg); Middleweight Men (-78kg), Women (-73kg), with ±2kg shown in table. Single elimination, draw lots. One 2-minute running round. One hit one point. Tied match winner is competitor who scored first (Advantage Point).
- Dancesports: One male/female pair per college. Latin dances Cha-Cha-Cha, Rumba, Jive. Derby elimination, three 90-second rounds, top 3 pairs advance; final pairs perform individually, dance selected by draw. Skating system ranking. Document does not specify judge count, complete skating algorithm, or detailed final ranking rules.
- Esports: Mobile Legends: Bang Bang, DOTA 2, Valorant. One college team per title, 5–7 players. Round-robin group stage BO1; top 4 advance; officials randomly shuffle playoff seeding. Double-elimination playoffs. Mobile quarters BO3 / semis BO3 / final BO5. PC quarters BO1 / semis BO3 / final BO5. Ties: head-to-head; 3+ use head-to-head mini-table, then average duration of won games (lower is better). Grand final reset is not defined. Forfeits use minimum series-winning score (1–0,2–0,3–0).

## Ambiguities requiring visible configurable defaults / official review
- Volleyball prose pools A4/B3 conflicts with example fixture table A3/B4; either uneven distribution can be edited.
- Volleyball ranking point allocation missing; do not present a chosen mapping as a quoted rule.
- Futsal progression, match draws, league points and tiebreaks absent.
- Badminton/table-tennis use game/set/match terminology inconsistently. Model team-tie rubbers and per-rubber sets separately if claiming full fidelity.
- Chess EDE and Sonneborn-Berger variant are named without precise formula; overall normalization absent. Standard overall tie example lists game points before match points while main category list puts match points first.
- Dancesport phrase “top three pairs from each participating college” contradicts one pair per college; likely top three overall, requiring confirmation. Full skating implementation needs adjudicator rules; a score sum must not be labeled skating.
- Double-elimination grand-final reset policy absent. Make configurable; do not infer official rule.
- No official pool draw or college color/mascot assignments supplied. Any seeded order/colors must be identified as editable app defaults.
