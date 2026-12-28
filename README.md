# Palakasan 2026 · Tournament Desk

A responsive tournament app based on the supplied **PALAKASAN 2026 SPODA Sports Events Guidelines**. Includes seven colleges and 26 events across basketball, volleyball, futsal, badminton, table tennis, chess, Arnis, dancesports, and esports.

## Run locally

Use Node.js 22 or newer. From the repository root, run

```sh
npm ci
npm start
```

Open http://127.0.0.1:5173. The development server stores records in memory for the current process. Visitors have view-only access. To test the admin locally, use separate development credentials and save the login file outside the repository.

```sh
PALAKASAN_ADMIN="$(node scripts/admin-config.js admin@example.test ../local-admin.txt)" npm start
```

## Website access

The Vercel project uses a connected private Blob store for shared tournament records. Its production secret `PALAKASAN_ADMIN` holds one email, a salted password verifier and a session signing key. The configuration script writes the site password to the specified private file and prints the configuration JSON to standard output. To rotate access, generate a new configuration, securely replace that secret and redeploy.

Visitors can browse the tournament, teams, schedule and standings. Choose **Admin sign in** with the site credentials to publish or edit. For the first publication, choose **Use 2026 template** or **Restore backup**. A JSON backup can bring over scores from an earlier installation.

## Use

1. Open **Colleges & teams** to add or edit colleges, short codes, and colors.
2. Open a tournament, then **Tournament settings**. Edit the sport name, division, participants, seed order, pool draw, format, points, series lengths, and ordered tiebreaks. Create additional events using **Create tournament**.
3. **Generate fixtures**, then select any match to set its date, venue, series length, and result. Times are entered and displayed in Philippine time (UTC+8). Match notes and explicit official winner decisions preserve equal numeric scores for Arnis advantage-point rulings.
4. Complete pool play and select **Create playoffs**. For esports, complete the round robin and select **Seed top 4 playoffs**; the top four are randomly shuffled as specified in the guidelines. Resolve qualifying ties first, using an agreed seed/draw order as a final tiebreak if needed.
5. Knockout results advance winners/losers automatically. Changing earlier results clears dependent results. Reopening group play removes its playoffs after confirmation; reopening an earlier Swiss round removes later rounds after confirmation.
6. Use **Standings**, **Match schedule**, CSV export, and print as needed. Record judges’ scores for Arnis Anyo or official placements for dancesports.
7. **Backup** downloads the complete workspace as JSON. **Guidelines & rules → Restore from backup** restores it after confirmation. Export before replacing data or changing tournament structures.

## Formats and editable rules

- Pool round robin with crossover playoffs and optional bronze match
- Single and double round robin
- Single elimination, seeded byes, optional bronze match
- Double elimination, winners/losers brackets, optional conditional grand-final reset
- Swiss pairings, avoiding rematches and rotating byes
- Custom fixtures with organizer-defined stages and rounds
- Judged points: five judges, trimmed average and deductions
- Skating system: official placement entry

Ordered tiebreak criteria include wins, ranking points, head-to-head, point differential, point ratio, points scored, set ratio, Buchholz, generic Sonneborn–Berger, and seed/draw order. Unresolved ties share a rank and block qualifying bracket seeding. Basketball distinguishes two-team and multi-team ties; volleyball supports tied-team mini-tables and editable clear/close-result ranking-point allocations.

## Source fidelity and limits

See [the guideline mapping](docs/guideline-mapping.md) and each event’s **Competition rules** for the distinction between supplied rules and app defaults.

- Pool allocations, display colors, and seed order are provisional, not the official draw. Separate previous finalists before generating official fixtures.
- Volleyball ranking-point allocations, futsal advancement and league points, and double-elimination reset policy need organizer confirmation. All are editable.
- Badminton and table-tennis results represent **college team-tie rubbers** (best of three), not each individual rubber’s sets. Table-tennis championship rubbers remain best of five individual sets on official score sheets.
- Chess calculates category match points and total board points. Generic head-to-head and Sonneborn–Berger do not implement every FIDE team EDE/unplayed-board variant. Overall Standard/Rapid/Blitz weighting and official EDE require arbiter calculations.
- Esports duration tiebreaks require officials’ calculations. Use the agreed seed order when a qualifying tie needs manual resolution. Per-match series lengths can be edited for each playoff phase.
- Dancesport placements are entered after official skating adjudication. This app does **not** calculate the WDSF skating algorithm. It keeps one current approved result per college; export preliminary results before entering finals.
- Arnis Anyo computes the trimmed average and original-score average tiebreak. Persistent ties require a repeat performance; keep the official decision in notes.
- Athlete eligibility, rosters, weights, disciplinary decisions, and individual racket-sport rubbers are maintained on official score sheets.

## Data and sharing

The site checks the admin session before each write. Viewer pages refresh every 30 seconds when visible. Concurrent edits use revision and ETag checks. Admin sessions last eight hours or until sign-out in that browser. Download a JSON backup before replacing records. Imported tournament data is visible to visitors once published.

## Development checks

```sh
npm run check
npm test
```

The engine suite covers scheduling, odd-team round robins, byes, double elimination (including reset), qualifying ties, pool crossover, Swiss pairings, editable ranking rules, official tied-score winners, and result correction.

Optional full browser verification (requires Python Playwright and Chromium):

```sh
python3 tests/browser_smoke.py
```

The browser smoke test uses an isolated browser profile and leaves the default workspace unchanged. Screenshots and test backups are written outside the checkout.

## Files

- `src/data.js`: supplied colleges, event defaults, and source notes
- `src/engine.js`: pure scheduling, standings, and progression functions
- `src/app.js`: interface, scoring and backup tools
- `api/` and `lib/`: server-side login, permissions and shared storage
- `src/styles.css`: responsive and print styles
- `tests/`: engine and browser checks

Each cloud task already has its own isolated environment. Reuse the existing checkout; do not create another Git worktree unless explicitly requested.
