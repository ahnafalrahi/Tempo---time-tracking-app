# Tempo — Time Tracking Web App

## Requirements
- Node.js LTS (includes npm)
- VS Code (recommended)

## Run on Windows
1. Extract this folder.
2. Open the `tempo-time-tracker` folder in VS Code.
3. Open Terminal > New Terminal. Make sure the terminal path is this folder (the one containing `package.json`).
4. Run `npm.cmd install` in PowerShell, or `npm install` in Command Prompt.
5. Run `npm.cmd run dev` in PowerShell, or `npm run dev` in Command Prompt.
6. Open the local URL printed by Vite, usually http://localhost:5173/.

## Included
- Start, pause, resume, discard, and save a timer.
- Projects and manual time entries.
- Dashboard, projects, entries, reports, and focus mode.
- Date filters: Past Month, Last Week, This Week.
- Science subject categories on a fresh workspace: Physics, Chemistry, Biology, Higher Mathematics.
- Blue-and-black dark mode; theme and date filter persist in browser storage.
- Browser `localStorage` persistence.

## Notes and limitations
- Data is stored locally in the browser on this device/profile. There is no account, cloud database, or cross-device sync.
- Existing workspaces retain non-legacy project categories. Old projects named exactly `Mobile Marketing` or `Development` are removed from the project list during migration; their historical entries remain in storage but may show as `Deleted project` until recreated/reassigned.
- The date filter affects dashboard summaries, charts, project breakdowns, entries, and report totals.
- A full dependency install and production build must be run on your machine with `npm install` and `npm run build`.
