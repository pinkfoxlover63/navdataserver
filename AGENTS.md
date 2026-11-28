# navdataserver

Node.js/CommonJS Express 5 API for MSFS navigation data stored in SQLite.

## Development

- Install dependencies with `npm install`; start from the repository root with `npm start` (`node .`). `node src/index.js` also starts the API.
- Configure `PORT` and `MSFS_PATH` in ignored `.env`; `.env-sample` documents the local port (`13126`) and reader path. The server reads `.env` from the current working directory.
- The runtime opens `data/navdata.sqlite` relative to the current working directory. The database is required and ignored by Git.
- Tests: `npm test` runs Jest. `scripts/main.test.js` starts a server on `PORT` or `13126` and needs the database; metadata AIRAC tests use mocked DB calls. There is no lint or typecheck configuration.

## Database generation

- Windows-only fetch script uses `resources/navdatareader/navdatareader.exe` unless `NAV_DATA_READER_EXE` overrides it.
- Run `npm run fetch -- --p "<simulator package path>"` or `node scripts/fetch_msfs_nav_data.js --fs MSFS --p "<simulator package path>" --o "data/navdata.sqlite"`.
- `MSFS_PATH` supplies the default package path; `FS` defaults to `MSFS`, and `DATA_OUTPUT` to `data/navdata.sqlite`. Script flags `--p`, `--fs`, and `--o` override these values.
- Fetch logs are best-effort relocated to `data/`; generated artifacts remain local.

## API structure

- Express serves `public/`, applies permissive GET/OPTIONS CORS, and dynamically loads `src/api/{version}/{endpoint}.js` for `GET /api/v{N}/{endpoint}/...`.
- v1 endpoints: `metadata`, `waypoints`, `ndb`, `vor`, `airways`, `airports`, `procedures`, `route`, `region`, `runway`, `frequencies`, and `taxipath`.
- Endpoints expose `request(req, res)` and generally use `src/utils/response.js` for `{ response: { status, message } }` responses. List endpoints include `data` and often `pagination`.
- Shared SQLite queries and pagination live in `src/database.js`; endpoints import it directly. Pagination defaults to 50 items and clamps `per_page` to 1–100.
- Nearby waypoint, NDB, VOR, airport, and airway searches use `lat`, `lon`, `radius` (nautical miles), and optional pagination. Region nearby uses the same query shape but checks distance to boundary geometry. Coordinate validation is handled in endpoint modules.
- Waypoint and radio-aid details use region/ident path segments; airport detail modules use airport ident; region detail uses boundary ID. Review the target endpoint before relying on exact query filters or response fields.
- `metadata` derives missing AIRAC cycle fields from `last_load_timestamp` and reports current cycle and whether the loaded data is outdated.

## Conventions

- Keep endpoint behavior and response shapes aligned with analogous existing endpoints.
- Explain valid parameter ranges in 400 responses.
- Database paths are cwd-relative; run scripts and tests from the repository root unless explicitly overriding paths.
- Syntax-check individual JavaScript files with `node --check <file>`. No lint/typecheck command is configured.
