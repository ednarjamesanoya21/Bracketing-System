# Palakasan 2026 · Tournament Desk

A responsive, dependency-free tournament app based on the supplied **PALAKASAN 2026 SPODA Sports Events Guidelines**. Includes seven colleges and 26 events across basketball, volleyball, futsal, badminton, table tennis, chess, Arnis, dancesports, and esports.

## Run locally

Requires Python 3. From the root of the `Bracketing-System` repository, run:

```sh
python3 -m http.server 5173 --bind 127.0.0.1
```

Open http://localhost:5173. This runs the offline version and saves data in your browser. Node.js 22+ is required for the unit tests and Vercel build.

For a downloaded copy, open a terminal in the extracted project folder instead of using the cloud-specific path above. Open the server on port 5173 in a browser. `npm start` runs the same command. There are no packages to install, API keys, accounts, external fonts, build steps, or required external services. Serve the files over HTTP; opening `index.html` directly with a `file:` URL does not support the JavaScript module imports reliably.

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

Everything is saved in this browser’s local storage. There is **no server database, authentication, live multi-user editing, or automatic device sync**. Do not rely on a private/incognito window for persistent tournament records. Download backups regularly, especially before clearing browser data. Import validates the workspace structure and bracket dependencies before replacing data. Imported text is escaped when rendered.

The static files can be hosted by any standard static web server. Changing the host/origin changes the browser storage location; export and restore a backup when moving. Do not use this development server to store confidential athlete documents.

## Development checks

```sh
npm run check
npm test
```

The engine suite covers scheduling, odd-team round robins, byes, double elimination (including reset), qualifying ties, pool crossover, Swiss pairings, editable ranking rules, official tied-score winners, and result correction.

Optional full browser verification (requires Python Playwright and Chromium):

```sh
PALAKASAN_URL=http://127.0.0.1:5173 python3 tests/browser_smoke.py
```

The browser smoke test uses an isolated browser profile and leaves the default workspace unchanged. Screenshots and test backups are written outside the checkout.

## Files

- `src/data.js`: supplied colleges, event defaults, and source notes
- `src/engine.js`: pure scheduling, standings, and progression functions
- `src/app.js`: interface, validation, local storage, backup tools
- `src/styles.css`: responsive and print styles
- `tests/`: engine and browser checks

Each cloud task already has its own isolated environment. Reuse the existing checkout; do not create another Git worktree unless explicitly requested.
