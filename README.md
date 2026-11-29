# Poker Dictionary

[![CI](https://github.com/sawyerpham/pokerdictionary/actions/workflows/ci.yml/badge.svg)](https://github.com/sawyerpham/pokerdictionary/actions/workflows/ci.yml)

A no-limit hold'em training platform: play configurable bots or a friend, drill preflop and postflop decisions, and solve spots with a Rust solver running in your browser.

**Live:** https://poker.sawyerpham.dev

[![Poker Dictionary home page](docs/home.png)](https://poker.sawyerpham.dev)

## Engineering highlights

- **Solver in the browser:** [b-inary/postflop-solver](https://github.com/b-inary/postflop-solver) (Discounted CFR, Rust) with a wrapper compiled to WebAssembly, running in a Web Worker. With shared memory it uses every core: a flop that takes about a minute on one core solves in under 15 seconds on 16.
- **Preflop model:** CFR+ over the 169 starting hands with postflop play estimated from equity, position and playability, fitted so each spot's overall fold/call/raise frequencies land within about 3 points of [BeyondGTO's](https://beyondgto.com/defense) published solver output.
- **Hidden information stays on the server:** in heads-up games the server deals, and each browser holds a secret seat token, so neither player receives the other's cards before a showdown.
- **Client-side game engine:** hand evaluation, Monte Carlo equity, side pots and bot decisions in TypeScript, so equity hints need no network round trip.
- **Precomputed flop libraries:** a resumable batch job runs the native build of the solver and stores every flop decision (about 40 KB a flop).
- **CI/CD:** every push to `main` is linted, tested and built, then deployed over SSH with a key limited to one command, followed by a health check.

**Stack:** React, TypeScript, Vite, Tailwind, Rust/WebAssembly, Python (FastAPI), SQLite, Docker, GitHub Actions.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React app] --> Engine[Game engine, TypeScript]
    UI --> Worker[Web Worker: solver, Rust/WASM]
  end
  subgraph Server[Docker on an ARM VM]
    API[FastAPI] --> DB[(SQLite)]
    API --> Data[Flop libraries and reports]
  end
  UI <-->|accounts, heads-up, coach| API
  API --> Ext[Google sign-in, Resend, DeepSeek]
  Desktop[Desktop batch job, native solver] -->|upload| Data
```

| Part | Where | Notes |
| --- | --- | --- |
| Game engine | [`src/engine/`](src/engine/) | Runs entirely in the browser, so the server stays light however many tables are open |
| Solver | [`solver/`](solver/), [`src/solver/`](src/solver/) | Rust crate and the worker that runs it |
| Backend | [`backend/app.py`](backend/app.py) | Serves the build; accounts, sync and the AI coach |
| Heads-up | [`backend/headsup.py`](backend/headsup.py) | Server-side dealing, games in memory, updates by long polling |
| Batch jobs | [`scripts/`](scripts/) | Flop libraries, board reports, preflop and push/fold charts |

## Features

**Play**
- 2–9 player cash game with side pots, animations and an equity hint
- Famous-style and archetype bots with every setting editable, or build your own
- Spectate an all-bot table at up to 4× speed
- Challenge a friend heads-up by link, with chosen blinds, buy-in and turn timer; idle tables close after 10 minutes, and signed-in players get a win rate

**Study**
- Solver for flop, turn and river spots, with node locking to see how to exploit an over-bettor or over-folder
- Trainer that grades flop, turn and river decisions by EV loss, including check / small bet / big bet sizing
- Drills for preflop, equity, pot odds, push/fold (1–25 bb equilibrium) and facing a raise (20–200 bb)
- Range builder and range quiz, scored by combos
- Daily flop with a streak, and board reports on how often each player bets each kind of flop

**Review and learn**
- Paste PokerStars or GGPoker hand histories for results by position, HUD stats and graded decisions, read in the browser
- Progress tracking with your costliest habits
- AI coach (Premium): send a screenshot of a hand and ask follow-up questions
- Guides, editable on the site by admins with live preview, version history and revert

## Run it locally

```sh
npm ci
npm run dev    # the front end; accounts, heads-up and the coach need the backend
npm test       # engine and solver checks
```

The built solver is committed, so Rust isn't needed. The flop libraries and board reports are not in git.

## Details

### Accounts and server settings

Sign in with Google or an emailed one-time link (sent through Resend), with cookie sessions. Ranges, drill progress, settings and bots sync across devices, newest copy wins.

Account types, each including everything below it:

- **owner:** emails listed in `OWNER_EMAILS`, set only on the server
- **admin:** granted and removed only by an owner; sets default and premium, sees the Admin page and its audit log of type changes
- **premium:** gets the AI coach, `COACH_DAILY` replies a day (30 by default). The server calls DeepSeek (`deepseek-flash`), so the key never reaches the browser
- **default**

Server settings go in `~/poker.env`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `OWNER_EMAILS`, `DEEPSEEK_API_KEY`, `COACH_DAILY`. A feature without its key is hidden.

### Building the solver

`sh solver/build.sh` (needs only Docker) builds two packages: `src/solver/pkg` (one core) and `src/solver/pkg-threads` (every core, through [wasm-bindgen-rayon](https://github.com/RReverser/wasm-bindgen-rayon); nightly Rust). The worker picks the threaded one when the page is cross-origin isolated, so the server sends COOP/COEP headers. Heads-up, a river spot with two bet sizes and raises solves in tens of milliseconds; a turn spot takes about a second with one bet size and five or six with two.

### Computing the flop libraries

Flops take minutes to solve, so the trainer's flops are computed ahead of time on a desktop. [`scripts/compute.ts`](scripts/compute.ts) runs the native solver ([`solver/native/`](solver/native/), built with `sh solver/native/build.sh`) over the pots in [`scripts/spots.ts`](scripts/spots.ts), with the site's ranges, to within 1% of the pot, into `public/flops`. It also writes the board reports, the facing-a-raise charts at other stack depths and the realization numbers the preflop model can use.

It runs one job at a time with a progress bar, uses half the CPU and memory at low priority by default, and resumes if stopped (`node scripts/compute.ts --list`). `sh deploy/upload-data.sh` copies the results to the server, where `compose.yml` mounts them. The standard libraries have raises on the flop only, to fit in memory; the trainer solves the turn live from the ranges that reached it, raises included.

### Tests

`npm test` checks:

- hand rankings against known cases, and equity against published odds (AA vs KK ≈ 82%)
- side-pot splits, the chip calculator and pot-odds math
- 1,600 bot hands at 2–10 players with uneven stacks: chips are conserved and every hand finishes
- facing-a-raise charts (aces always re-raise; the big blind defends wider against the button than against UTG) and reading two sample hand histories
- a toy river with the textbook answer (with a pot-size bet, one bluff per two value bets and a half-time call), plus turn and flop spots in the solver

CI runs lint, these tests, the build, the backend check ([`backend/check.py`](backend/check.py)) and a Docker image build on pushes to `main` and on pull requests.

### Deploying

A push to `main` that passes CI redeploys the site. The `deploy` job SSHes in with a key (the `DEPLOY_SSH_KEY` Actions secret) whose only allowed command is [`deploy/cd.sh`](deploy/cd.sh): pull, rebuild, wait until healthy. By hand: `sh deploy/cd.sh` on the server.

## License

The solver and its wrapper are AGPL-3.0-or-later; the rest of this repo is [MIT](LICENSE).
