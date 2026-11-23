# navdataserver

Node/CommonJS Express 5 API over a SQLite MSFS navigation database.

## Run

- Install: `npm install`
- Start API from repo root (DB path is cwd-relative): `node src/index.js`
- `package.json` has no `start` script.
- Requires `.env` with `PORT` and `MSFS_PATH`; `.env` is gitignored. `.env-sample` is only a template and has empty `MSFS_PATH`.
- Port in current local setup is `13126`.

## Fetch/regenerate DB

- Windows-only: uses `resources/navdatareader/navdatareader.exe`.
- `npm run fetch` hardcodes MSFS path `E:\SteamLibrary\steamapps\common\MicrosoftFlightSimulator\pkg`.
- Override path/output: `node scripts/fetch_msfs_nav_data.js --fs MSFS --p "<sim pkg path>" --o data\navdata.sqlite`
- `DATA_OUTPUT` env can override output path; `FS` env defaults to `MSFS`.
- Fetch is long-running and produces `data/navdata.sqlite` (~0.8 GB); logs are moved into `data/`.
- `data/` is gitignored and required at runtime.

## API

- Route pattern: `GET /api/v{N}/{endpoint}/...` dynamically loads `src/api/{version}/{endpoint}.js` and calls `.request(req, res)`.
- Endpoints: `metadata`, `waypoints`.
- Waypoints:
  - Search: `/api/v1/waypoints/?name=...&region=...&type=...&per_page=...&page=...`
  - By region/ident: `/api/v1/waypoints/{region}/{ident}`
  - Nearby by radius (nm): `/api/v1/waypoints/nearby?lat=...&lon=...&radius=...` returns waypoints within radius, sorted by distance; supports `per_page` and `page`.
  - `per_page` is clamped to 1-100; default 50.
- Response shape: `{ response: { status, message }, data, pagination? }`.

## Database

- `data/navdata.sqlite` is opened with WAL mode and verbose SQL logging (every query prints SQL).
- DB path is relative to cwd, not module location.
- Endpoints obtain DB through `require("../../database")`; `src/index.js` no longer exports it.
- Waypoint columns include `laty`/`lonx`, mapped by `standardization()`.
- Nearby search filters `nav_id IS NULL`, computes haversine distance in SQL, and applies `LIMIT`/`OFFSET` in SQL.

## Verification

- Tests: `npm test` runs Jest endpoint tests in `scripts/main.test.js`; they start and stop the server on `PORT`.
- No lint or typecheck config.
- Manual check: start server, then `Invoke-RestMethod http://localhost:13126/api/v1/metadata` and a waypoints request.
- Syntax check individual files with `node --check <file>`.
