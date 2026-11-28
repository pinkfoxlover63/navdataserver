# navdataserver

A Node.js and Express API for querying Microsoft Flight Simulator navigation data stored in SQLite. It exposes airports, waypoints, radio navigation aids, airways, procedures, runways, frequencies, taxi paths, boundaries, and route parsing.

## Requirements

- Node.js compatible with the versions of Express 5 and Jest in `package.json`
- A generated `data/navdata.sqlite` database
- For fetching data: Windows and the bundled `resources/navdatareader/navdatareader.exe`

## Setup

```sh
npm install
```

Copy `.env-sample` to `.env`, then set the simulator package path and API port:

```dotenv
MSFS_PATH="C:\\Program Files (x86)\\Steam\\steamapps\\common\\MicrosoftFlightSimulator\\Package"
PORT=13126
```

The server loads `.env` from the process working directory. Start it from the repository root because the SQLite path is `data/navdata.sqlite`, relative to the working directory.

```sh
npm start
```

The API listens on the configured `PORT`. Static files in `public/` are served from the same server.

## Navigation database

Fetch or regenerate the database on Windows with:

```sh
npm run fetch -- --p "<simulator package path>"
```

Or invoke the script directly with explicit options:

```sh
node scripts/fetch_msfs_nav_data.js --fs MSFS --p "<simulator package path>" --o "data/navdata.sqlite"
```

Options and environment overrides:

- `--p`: simulator package path; defaults to `MSFS_PATH`, or the script's built-in Steam path.
- `--fs`: simulator identifier; defaults to `FS`, then `MSFS`.
- `--o`: SQLite output path; defaults to `DATA_OUTPUT`, then `data/navdata.sqlite`.
- `NAV_DATA_READER_EXE`: optional path to a different navdata-reader executable.

The generated database and fetch logs are local data; `data/` is gitignored. The API needs the database file to start successfully.

## API

All API routes use `/api/v1/{endpoint}`. Endpoints support `GET`; CORS is enabled for all origins, and `OPTIONS` requests are answered with `204`.

| Endpoint | Purpose | Example |
| --- | --- | --- |
| `metadata` | Database load information and AIRAC cycle status | `/api/v1/metadata` |
| `waypoints` | Search, lookup by region and ident, nearby search | `/api/v1/waypoints/?name=DEVID` |
| `ndb` | NDB search, lookup, nearby search | `/api/v1/ndb/nearby?lat=40&lon=-73&radius=10` |
| `vor` | VOR search, lookup, nearby search | `/api/v1/vor/AG/HN` |
| `airports` | Airport search, lookup by ICAO ident, nearby search | `/api/v1/airports/?ident=KJFK` |
| `airways` | Airway search, fragments, nearby search | `/api/v1/airways/A/1` |
| `procedures` | Procedure search and lookup by airport/procedure ID | `/api/v1/procedures/?airport=KJFK&type=SID` |
| `route` | Parse a route between airports | `/api/v1/route?start=KJFK&end=KLAX&route=...` |
| `region` | Boundary search, lookup by ID, nearby boundaries | `/api/v1/region/nearby?lat=40&lon=-73&radius=10` |
| `runway` | Runways and runway-end details for an airport | `/api/v1/runway/KJFK` |
| `frequencies` | Frequencies for an airport | `/api/v1/frequencies/KJFK` |
| `taxipath` | Taxi paths for an airport | `/api/v1/taxipath/KJFK` |

Search endpoints accept `per_page` and `page`; page size defaults to 50 and is clamped to 1–100. Nearby endpoints accept `lat`, `lon`, and `radius` (nautical miles), and return results ordered by distance where applicable. Nearby latitude must be from -90 to 90, longitude from -180 to 180, and radius greater than zero.

Waypoint and radio-aid lookups use `/{region}/{ident}`. Airport lookups use `/{ident}`. Boundary lookup uses `/{boundary_id}`. Most successful responses have `{ "response": { "status": 200, "message": "OK" }, "data": ... }`; list responses may also include `pagination`. Errors return the same `response` object with an appropriate HTTP status and message.

Route parsing requires `start`, `end`, and `route`; optional `start_runway` and `end_runway` values select runway ends. Use space-separated route tokens for fixes, airways, and optional SID/STAR procedures. The response includes resolved fixes, procedures, and warnings.

## Tests

Run the Jest suite from the repository root with a usable `.env` and `data/navdata.sqlite`:

```sh
npm test
```

The endpoint tests launch the server on `PORT` (or `13126`) and query the local navigation database. AIRAC calculation tests do not require HTTP calls.
