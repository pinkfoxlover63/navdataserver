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

The endpoints are listed below. Parameters marked with * are required.

### 1. `GET` metadata
---

Endpoint: `/api/v1/metadata/`
Params: none

```json
{
  "response": {
    "status": 200,
    "message": "OK"
  },
  "data": {
    "db_version_major": 14,
    "db_version_minor": 29,
    "last_load_timestamp": "2026-11-28T15:59:22.380",
    "has_sid_star": 1,
    "airac_cycle": "2612",
    "valid_through": "2026-12-23",
    "data_source": "MSFS",
    "compiler_version": "atools 4.0.18 (revision 62ad4270) Navdatareader 1.2.4 (3e1db66)",
    "properties": null,
    "current_airac_cycle": "2612",
    "airac_outdated": false
  }
}
```

### 2. `GET` airports
---

**Search for airports**
Endpoint: `/api/v1/airports/`
Params:

| paramater | description |
| :--- | :--- |
| `name` | Airport name (partital match) |
| `region` | Airport region |
| `city` | City that airport located |
| `ident` | Exact airport ICAO code |

Example: `/api/v1/airports?city=Los%20Angeles`

```json
{
  "data": [
    {
      "ident": "KWHP",
      "name": "Whiteman",
      "city": "Los Angeles",
      "state": "California",
      "country": null,
      "region": "K2",
      "frequencies": "localhost:13126/api/v1/frequencies/KWHP",
      "taxi_path": "localhost:13126/api/v1/taxipath/KWHP",
      "runway": "localhost:13126/api/v1/runway/KWHP",
      "is_closed": false,
      "is_military": false,
      "altitude": 981,
      "longtitude": -118.413436889648,
      "latitude": 34.2593307495117,
      "mag_var": 11.5698413848877,
      "coordinates": {
        "lon": -118.413436889648,
        "lat": 34.2593307495117
      },
      "metadata": {
        "id": 8169,
        "url": "localhost:13126/api/v1/airports/KWHP"
      }
    },
    ... And more 5 results
  ],
  "pagination": {
    "per_page": 50,
    "page": 1,
    "offset": 0
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

**Get exact airport info**
Endpoint: `/api/v1/airports/<ident>`
Params: none

Example: `/api/v1/airports/KLAX`

```json
{
  "data": {
    "ident": "KLAX",
    "name": "Los Angeles Intl",
    "city": "Los Angeles",
    "state": "California",
    "country": null,
    "region": "P",
    "frequencies": "localhost:13126/api/v1/frequencies/KLAX",
    "taxi_path": "localhost:13126/api/v1/taxipath/KLAX",
    "runway": "localhost:13126/api/v1/runway/KLAX",
    "is_closed": false,
    "is_military": false,
    "altitude": 111,
    "longtitude": -118.409332275391,
    "latitude": 33.9424743652344,
    "mag_var": 11.4835577011108,
    "coordinates": {
      "lon": -118.409332275391,
      "lat": 33.9424743652344
    },
    "metadata": {
      "id": 103351,
      "url": "localhost:13126/api/v1/airports/KLAX"
    }
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

**Get nearby airports**
Endpoint: `/api/v1/airports/nearby`
Params: `lat`* (-90 to 90), `lon`* (-180 to 180), `radius`* (nautical miles, greater than 0); optional `per_page`, `page`.


Example: `/api/v1/airports/nearby?lon=-118.4&lat=33.9&radius=20`

```json
{
  "data": [
    {
      "ident": "KLAX",
      "name": "Los Angeles Intl",
      "city": "Los Angeles",
      "state": "California",
      "country": null,
      "region": "P",
      "frequencies": "localhost:13126/api/v1/frequencies/KLAX",
      "taxi_path": "localhost:13126/api/v1/taxipath/KLAX",
      "runway": "localhost:13126/api/v1/runway/KLAX",
      "is_closed": false,
      "is_military": false,
      "altitude": 111,
      "longtitude": -118.409332275391,
      "latitude": 33.9424743652344,
      "mag_var": 11.4835577011108,
      "coordinates": {
        "lon": -118.409332275391,
        "lat": 33.9424743652344
      },
      "metadata": {
        "id": 103351,
        "url": "localhost:13126/api/v1/airports/KLAX"
      }
    },
    ... and more 9 results
  ],
  "pagination": {
    "per_page": 50,
    "page": 1,
    "offset": 0
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```


### 3. `GET` waypoints
---

**Search waypoints**
Endpoint: `/api/v1/waypoints/`
Params:

| parameter | description |
| :--- | :--- |
| `name` | Waypoint identifier search |
| `region` | Region code |
| `type` | Waypoint type |
| `per_page` | Results per page (default 50, maximum 100) |
| `page` | Page number (default 1) |

Example: `/api/v1/waypoints/?name=DEVID`

```json
{
  "data": [
    {
      "ident": "DEVID",
      "latitude": 88.9999923706055,
      "longtitude": -168.973281860352,
      "region": "UL",
      "type": "RNAV",
      "mag_var": -147.215209960938,
      "is_artificial": false,
      "is_airport_link": false,
      "metadata": {
        "id": 1,
        "url": "localhost:13126/api/v1/waypoints/UL/DEVID"
      },
      "coordinates": {
        "lon": -168.973281860352,
        "lat": 88.9999923706055
      }
    }
  ],
  "pagination": {
    "per_page": 50,
    "page": 1,
    "offset": 0
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

**Get a waypoint by region and ident**
Endpoint: `/api/v1/waypoints/<region>/<ident>`

Example: `/api/v1/waypoints/UL/DEVID`

```json
{
  "data": {
    "ident": "DEVID",
    "latitude": 88.9999923706055,
    "longtitude": -168.973281860352,
    "region": "UL",
    "type": "RNAV",
    "mag_var": -147.215209960938,
    "is_artificial": false,
    "is_airport_link": false,
    "metadata": {
      "id": 1,
      "url": "localhost:13126/api/v1/waypoints/UL/DEVID"
    },
    "coordinates": {
      "lon": -168.973281860352,
      "lat": 88.9999923706055
    }
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

**Get nearby waypoints**
Endpoint: `/api/v1/waypoints/nearby`
Params: `lat`* (-90 to 90), `lon`* (-180 to 180), `radius`* (nautical miles, greater than 0); optional `per_page`, `page`.

Example: `/api/v1/waypoints/nearby?lat=40.7984&lon=-73.7962&radius=10`

List responses include `data` and `pagination`; nearby results are ordered by distance.

### 4. `GET` NDBs
---

**Search NDBs**
Endpoint: `/api/v1/ndb/`
Params:

| parameter | description |
| :--- | :--- |
| `name` | NDB name search |
| `ident` | NDB identifier search |
| `region` | Region code |
| `type` | NDB type |
| `per_page` | Results per page (default 50, maximum 100) |
| `page` | Page number (default 1) |

Example: `/api/v1/ndb/?ident=KK`

```json
{
  "data": [
    {
      "ident": "KK",
      "name": "KONG KONG",
      "region": "WM",
      "is_airport_link": false,
      "type": "H",
      "frequency": 28600,
      "range": 75,
      "mag_var": 0.20001220703125,
      "alt": 130,
      "longtitude": 103.989929199219,
      "latitude": 1.52159881591797,
      "coordinates": {
        "lon": 103.989929199219,
        "lat": 1.52159881591797
      },
      "metadata": {
        "id": 2964,
        "url": "localhost:13126/api/v1/ndb/WM/KK"
      }
    },
    {
      "ident": "KK",
      "name": "KIRAKIRA",
      "region": "AG",
      "is_airport_link": false,
      "type": "H",
      "frequency": 28800,
      "range": 75,
      "mag_var": 9.29998779296875,
      "alt": 100,
      "longtitude": 161.897216796875,
      "latitude": -10.4500045776367,
      "coordinates": {
        "lon": 161.897216796875,
        "lat": -10.4500045776367
      },
      "metadata": {
        "id": 3351,
        "url": "localhost:13126/api/v1/ndb/AG/KK"
      }
    }
  ],
  "pagination": {
    "per_page": 50,
    "page": 1,
    "offset": 0
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

**Get an NDB by region and ident**
Endpoint: `/api/v1/ndb/<region>/<ident>`

Example: `/api/v1/ndb/PA/LUR`

```json
{
  "data": {
    "ident": "LUR",
    "name": "CAPE LISBURNE",
    "region": "PA",
    "is_airport_link": false,
    "type": "H",
    "frequency": 38500,
    "range": 75,
    "mag_var": 7,
    "alt": 61,
    "longtitude": -166.07600402832,
    "latitude": 68.8712539672852,
    "coordinates": {
      "lon": -166.07600402832,
      "lat": 68.8712539672852
    },
    "metadata": {
      "id": 1,
      "url": "localhost:13126/api/v1/ndb/PA/LUR"
    }
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

**Get nearby NDBs**
Endpoint: `/api/v1/ndb/nearby`
Params: `lat`* (-90 to 90), `lon`* (-180 to 180), `radius`* (nautical miles, greater than 0); optional `per_page`, `page`.

Example: `/api/v1/ndb/nearby?lat=68.871254&lon=-166.076004&radius=10`

List responses include `data` and `pagination`; nearby results are ordered by distance.

### 5. `GET` VORs
---

**Search VORs**
Endpoint: `/api/v1/vor/`
Params: `name`, `ident`, `region`, `type`, `per_page`, and `page`.

Example: `/api/v1/vor/?name=HONIARA`

```json
{
  "data": [
    {
      "ident": "HN",
      "name": "HONIARA",
      "region": "AG",
      "is_airport_link": false,
      "type": "H",
      "frequency": 113600,
      "channel": null,
      "range": 195,
      "mag_var": 9,
      "dme_only": false,
      "dme_altitude": 69,
      "dme_coordinates": {
        "lon": 160.037261962891,
        "lat": -9.43513488769531
      },
      "alt": 69,
      "longtitude": 160.037261962891,
      "latitude": -9.43513488769531,
      "coordinates": {
        "lon": 160.037261962891,
        "lat": -9.43513488769531
      },
      "metadata": {
        "id": 4896,
        "url": "localhost:13126/api/v1/vor/AG/HN"
      }
    }
  ],
  "pagination": {
    "per_page": 50,
    "page": 1,
    "offset": 0
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

**Get a VOR by region and ident**
Endpoint: `/api/v1/vor/<region>/<ident>`

Example: `/api/v1/vor/AG/HN`

**Get nearby VORs**
Endpoint: `/api/v1/vor/nearby`
Params: `lat`* (-90 to 90), `lon`* (-180 to 180), `radius`* (nautical miles, greater than 0); optional `per_page`, `page`.

Example: `/api/v1/vor/nearby?lat=-9.435135&lon=160.037262&radius=10`

List responses include `data` and `pagination`; nearby results are ordered by distance.

### 6. `GET` airways
---

**Search airways**
Endpoint: `/api/v1/airways/`
Params: `name`, `type`, `fragment`, `per_page`, and `page`.

Example: `/api/v1/airways/?name=UL&per_page=10`

```json
{
  "data": [
    {
      "name": "UL102",
      "type": "J",
      "fragment": 1,
      "metadata": {
        "id": 52700,
        "url": "localhost:13126/api/v1/airways/UL102/1"
      }
    },
    {
      "name": "UL124",
      "type": "J",
      "fragment": 1,
      "metadata": {
        "id": 52705,
        "url": "localhost:13126/api/v1/airways/UL124/1"
      }
    },
    ... and other items
  ],
  "response": {
    "status": 200,
    "message": "OK"
  },
  "pagination": {
    "per_page": 10,
    "page": 1,
    "offset": 0
  }
}
```

**Get an airway or fragment**
Endpoints: `/api/v1/airways/<airway>` and `/api/v1/airways/<airway>/<fragment>`.

Example: `/api/v1/airways/A/1`

```json
{
  "name": "A",
  "fragment_count": 3,
  "fragments": [
    {
      "fragment": 1,
      "airway_type": "V",
      "sequences": [
        {
          "sequence": 1,
          "waypoint": {
            "ident": "SHELT",
            "latitude": 22.2888031005859,
            "longtitude": 114.152313232422,
            "region": "VH",
            "type": "WN",
            "mag_var": -3.35072207450867,
            "is_artificial": false,
            "is_airport_link": false,
            "metadata": {
              "id": 234004,
              "url": "localhost:13126/api/v1/waypoints/VH/SHELT"
            },
            "coordinates": {
              "lon": 114.152313232422,
              "lat": 22.2888031005859
            }
          },
          "min_alt": 0,
          "max_alt": 0
        },
        ... and more 5 items
  ]
}
```


**Get airways near a coordinate**
Endpoint: `/api/v1/airways/nearby`
Params: `lat`* (-90 to 90), `lon`* (-180 to 180), `radius`* (nautical miles, greater than 0); optional `per_page`, `page`.

Example: `/api/v1/airways/nearby?lat=22.246666&lon=113.613342&radius=10`

List responses include `data` and `pagination`.

### 7. `GET` procedures
---

**Search procedures**
Endpoint: `/api/v1/procedures/`
Params:

| parameter | description |
| :--- | :--- |
| `airport` | Airport ICAO identifier |
| `name` | Procedure name or fix identifier |
| `type` | `SID`, `STAR`, or approach type |
| `runway` | Runway name |
| `per_page` | Results per page (default 50, maximum 100) |
| `page` | Page number (default 1) |

Example: `/api/v1/procedures/?airport=KLAX&type=STAR`

```json
{
  "data": [
    {
      "name": "ANJLL4",
      "type": "GPS",
      "runway": null,
      "procedure_type": "STAR",
      "altitude": null,
      "heading": null,
      "missed_altitude": null,
      "metadata": {
        "id": 5541,
        "url": "localhost:13126/api/v1/procedures/KLAX/5541"
      }
    },
    ... and many more items
  ],
  "pagination": {
    "per_page": 50,
    "page": 1,
    "offset": 0
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

**Get a procedure by airport and procedure ID**
Endpoint: `/api/v1/procedures/<airport ICAO ident>/<procedure id>`

Example: `/api/v1/procedures/KLAX/<procedure-id>`

```json
{
  "data": {
    "name": "ANJLL4",
    "type": "GPS",
    "altitude": null,
    "heading": null,
    "missed_altitude": null,
    "legs": [
      {
        "is_missed": false,
        "type": "IF",
        "alt_descriptor": "B",
        "turn_direction": null,
        "is_flyover": false,
        "is_true_course": false,
        "course": 0,
        "distance": 0,
        "time": null,
        "theta": 0,
        "rho": 0,
        "altitude1": 24000,
        "altitude2": 19000,
        "speed_limit_type": null,
        "speed_limit": null,
        "vertical_angle": null,
        "fix_information": {
          "ident": "ANJLL",
          "latitude": 34.2112007141113,
          "longtitude": -116.982780456543,
          "region": "K2",
          "type": "RNAV",
          "mag_var": 11.0396127700806,
          "is_artificial": false,
          "is_airport_link": true,
          "airport": {
            "id": 103351,
            "ident": "KLAX"
          },
          "coordinates": {
            "lon": -116.982780456543,
            "lat": 34.2112007141113
          }
        }
      },
      ... and another legs
    ],
    "transitions": [
      {
        "ident": "SHTNR",
        "type": "F",
        "altitude": null,
        "legs": [
          {
            "is_missed": false,
            "type": "IF",
            "alt_descriptor": null,
            "turn_direction": null,
            "is_flyover": false,
            "is_true_course": false,
            "course": 0,
            "distance": 0,
            "time": null,
            "theta": 0,
            "rho": 0,
            "altitude1": 0,
            "altitude2": 0,
            "speed_limit_type": null,
            "speed_limit": null,
            "vertical_angle": null,
            "fix_information": {
              "ident": "SHTNR",
              "latitude": 35.1246871948242,
              "longtitude": -115.577835083008,
              "region": "K2",
              "type": "RNAV",
              "mag_var": 11.0069999694824,
              "is_artificial": false,
              "is_airport_link": true,
              "airport": {
                "id": 103351,
                "ident": "KLAX"
              },
              "coordinates": {
                "lon": -115.577835083008,
                "lat": 35.1246871948242
              }
            }
          },
          ... and another legs in transitions
        ]
      },
      ... and another transitions
    ]
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

### 8. `GET` route
---

Parse a route between two airports, expanding airway fixes and resolving optional SID/STAR procedures.

Endpoint: `/api/v1/route/`
Params:

| parameter | description |
| :--- | :--- |
| `start`* | Starting airport ICAO identifier (2–4 letters or digits) |
| `end`* | Destination airport ICAO identifier (2–4 letters or digits) |
| `route`* | Space-separated route tokens: fixes, airways, and optional procedures; up to 100 tokens and 1000 characters |
| `start_runway` | Available runway end at the departure airport, e.g. `25L` |
| `end_runway` | Available runway end at the destination airport, e.g. `25R` |

Example: `/api/v1/route?start=KJFK&end=KLAX&route=GREKI%20J60%20MERIT`

The response contains resolved fixes, procedures, and any route warnings.

### 9. `GET` regions
---

**Search regions**
Endpoint: `/api/v1/region/`
Params: `name`, `type`, `per_page`, and `page`.

Example: `/api/v1/region/?name=SMITHERS`

```json
{
  "data": [
    {
      "name": "SMITHERS",
      "min_altitude": {
        "type": "MSL",
        "altitude": 12500
      },
      "max_altitude": {
        "type": "MSL",
        "altitude": 100000
      },
      "coordinates": {
        "min": {
          "lon": -128.391662597656,
          "lat": 54.2666664123535
        },
        "max": {
          "lon": -126.650833129883,
          "lat": 55.408332824707
        }
      },
      "geometry": {
        "type": "Buffer",
        "data": [BufferArray]
      },
      "url": "localhost:13126/api/v1/region/1"
    },
    ... and other regions
  ],
  "pagination": {
    "per_page": 50,
    "page": 1,
    "offset": 0
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

**Get a region by boundary ID**
Endpoint: `/api/v1/region/<boundary id>`

**Get regions near a coordinate**
Endpoint: `/api/v1/region/nearby`
Params: `lat`* (-90 to 90), `lon`* (-180 to 180), `radius`* (nautical miles, greater than 0); optional `per_page`, `page`.

Example: `/api/v1/region/nearby?lat=54.781&lon=-127.167&radius=10`

List responses include boundary altitude limits and geometry. Nearby results include `distance_nm`.

### 10. `GET` runways
---

Get runway and runway-end information for an airport.

Endpoint: `/api/v1/runway/<airport ICAO ident>`
Params: none.

Example: `/api/v1/runway/VVCR`

```json
{
  "data": {
    "airport_ident": "VVCR",
    "runways": [
      {
        "name": "02L/20R",
        "surface": "CE",
        "length": 9959,
        "width": 139,
        "heading": 198.844177246094,
        "marking_flags": 32895,
        "edge_light": "H",
        "center_light": null,
        "has_center_red": false,
        "p_longtitude": 109.223815917969,
        "p_latitude": 12.0110931396484,
        "s_longtitude": 109.214782714844,
        "s_latitude": 11.9852437973022,
        "altitude": 29,
        "longtitude": 109.219299316406,
        "latitude": 11.9981689453125,
        "coordinates": {
          "primary": {
            "longtitude": 109.223815917969,
            "latitude": 12.0110931396484
          },
          "secondary": {
            "longtitude": 109.214782714844,
            "latitude": 11.9852437973022
          },
          "longtitude": 109.219299316406,
          "latitude": 11.9981689453125
        },
        "runway_end": {
          "primary": {
            "name": "20R",
            "offset_threshold": 0,
            "blast_pad": 639,
            "overrun": 0,
            "has_closed_markings": false,
            "has_stol_markings": false,
            "is_takeoff": true,
            "is_landing": true,
            "is_pattern": "L",
            "approach_light": null,
            "has_end_lights": false,
            "has_reils": true,
            "has_touchdown_lights": false,
            "ils_ident": null,
            "heading": 198.844177246094,
            "altitude": 29,
            "longtitude": 109.223815917969,
            "latitude": 12.0110931396484,
            "coordinates": {
              "lon": 109.223815917969,
              "lat": 12.0110931396484
            },
            "vasi": {
              "left": {
                "type": "PAPI4",
                "pitch": 3
              }
            },
            "has_ils": false
          },
          "secondary": {
            "name": "02L",
            "offset_threshold": 0,
            "blast_pad": 1026,
            "overrun": 0,
            "has_closed_markings": false,
            "has_stol_markings": false,
            "is_takeoff": true,
            "is_landing": true,
            "is_pattern": "L",
            "approach_light": null,
            "has_end_lights": false,
            "has_reils": true,
            "has_touchdown_lights": false,
            "ils_ident": "ICR",
            "heading": 18.8441772460938,
            "altitude": 29,
            "longtitude": 109.214782714844,
            "latitude": 11.9852437973022,
            "coordinates": {
              "lon": 109.214782714844,
              "lat": 11.9852437973022
            },
            "vasi": {
              "right": {
                "type": "PAPI4",
                "pitch": 3.5
              }
            },
            "has_ils": true,
            "ils": {
              "ident": "ICR",
              "name": "ILS RW02L",
              "type": "U",
              "frequency": 110700,
              "range": 27,
              "mag_var": -1.20000004768372,
              "has_backcourse": true,
              "dme_range": 27,
              "dme_altitude": 20,
              "gs_range": 27,
              "gs_pitch": 3.5,
              "gs_altitude": 20,
              "loc_heading": 18.7999992370605,
              "loc_width": 3.59999990463257,
              "altitude": 46,
              "coordinates": {
                "dme": {
                  "lon": 109.216491699219,
                  "lat": 11.9869918823242
                },
                "gs": {
                  "lon": 109.216491699219,
                  "lat": 11.9869918823242
                },
                "end": {
                  "1": {
                    "lon": 109.179885864258,
                    "lat": 11.8702077865601
                  },
                  "2": {
                    "lon": 109.170776367188,
                    "lat": 11.8732423782349
                  },
                  "mid": {
                    "lon": 109.176849365234,
                    "lat": 11.8761148452759
                  }
                },
                "lon": 109.224700927734,
                "lat": 12.0136566162109
              }
            }
          }
        }
      }
    ]
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

### 11. `GET` frequencies
---

Get radio frequencies for an airport.

Endpoint: `/api/v1/frequencies/<airport ICAO ident>`
Params: none.

Example: `/api/v1/frequencies/KLAX`

```json
{
  "data": {
    "airport_ident": "KLAX",
    "frequencies": [
      {
        "type": "A",
        "frequency": 119850000,
        "name": "SOCAL"
      },
      ... and other frequencies
    ]
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

### 12. `GET` taxi paths
---

Get taxi-path information for an airport.

Endpoint: `/api/v1/taxipath/<airport ICAO ident>`
Params: none.

Example: `/api/v1/taxipath/KLAX`

```json
{
  "data": {
    "airport_ident": "KLAX",
    "taxi_path": [
      {
        "type": "P",
        "surface": "CE",
        "width": 80,
        "name": "",
        "start_coordinates": {
          "lon": -118.405899047852,
          "lat": 33.9404602050781
        },
        "end_coordinates": {
          "lon": -118.406112670898,
          "lat": 33.9404220581055
        }
      },
      ... very very much other items
    ]
  },
  "response": {
    "status": 200,
    "message": "OK"
  }
}
```

## Tests

Run the Jest suite from the repository root with a usable `.env` and `data/navdata.sqlite`:

```sh
npm test
```

The endpoint tests launch the server on `PORT` (or `13126`) and query the local navigation database. AIRAC calculation tests do not require HTTP calls.
