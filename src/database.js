const Database = require("better-sqlite3")
const db = new Database('data/navdata.sqlite', {verbose: console.log})
db.pragma('journal_mode = WAL')

const metadata = db.prepare("SELECT * FROM metadata")
const waypoint = db.prepare("SELECT * FROM waypoint WHERE upper(ident) LIKE ? AND upper(region) LIKE ?")
const vor = db.prepare("SELECT * FROM vor WHERE upper(ident) LIKE ? AND upper(region) LIKE ?")
const ndb = db.prepare("SELECT * FROM ndb WHERE upper(ident) LIKE ? AND upper(region) LIKE ?")
const waypointid = db.prepare("SELECT * FROM waypoint WHERE waypoint_id = ?")
const airwayFrag = db.prepare("SELECT * FROM airway WHERE airway_name LIKE ? AND airway_fragment_no = ?")
const airway = db.prepare("SELECT * FROM airway WHERE airway_name LIKE ?")
const airwayByWaypointId = db.prepare('WITH RankedMatches AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY airway_name, airway_fragment_no ORDER BY airway_id ASC) AS rn FROM airway WHERE (from_waypoint_id = ? OR to_waypoint_id = ?)) SELECT * FROM RankedMatches WHERE rn=1')
const airport = db.prepare("SELECT * FROM airport WHERE ident LIKE ?")
const airportById = db.prepare("SELECT * FROM airport WHERE airport_id = ?")
const frequencies = db.prepare("SELECT * FROM com WHERE airport_id = ?")
const taxipath = db.prepare("SELECT * FROM taxi_path WHERE airport_id = ?")
const runway = db.prepare("SELECT * FROM runway WHERE airport_id = ?")
const runwayEnd = db.prepare("SELECT * FROM runway_end WHERE runway_end_id = ?")
const runwayId = db.prepare("SELECT * FROM runway WHERE runway_id = ?") 
const procedure = db.prepare("SELECT * FROM approach WHERE approach_id = ? AND airport_ident LIKE ?")
const procedureFix = db.prepare("SELECT * FROM approach_leg WHERE approach_id = ?")
const transition = db.prepare("SELECT * FROM transition WHERE approach_id = ?")
const transitionLeg = db.prepare("SELECT * FROM transition_leg WHERE transition_id = ? ORDER BY transition_leg_id")
const routeWaypoints = db.prepare("SELECT * FROM waypoint WHERE upper(ident) = upper(?) ORDER BY waypoint_id")
const routeWaypointByRegion = db.prepare("SELECT * FROM waypoint WHERE upper(ident) = upper(?) AND upper(region) = upper(?) ORDER BY waypoint_id")
const routeProcedures = db.prepare("SELECT * FROM approach WHERE airport_ident = ? AND upper(fix_ident) = upper(?) AND suffix = ? ORDER BY approach_id")
const routeProceduresByName = db.prepare("SELECT * FROM approach WHERE upper(fix_ident) = upper(?) AND suffix = ? ORDER BY airport_ident, approach_id")
const routeRunwayEnds = db.prepare("SELECT re.* FROM runway r JOIN airport a ON a.airport_id = r.airport_id JOIN runway_end re ON re.runway_end_id IN (r.primary_end_id, r.secondary_end_id) WHERE a.ident = ? ORDER BY re.name")
const routeAirway = db.prepare("SELECT * FROM airway WHERE upper(airway_name) = upper(?) ORDER BY airway_fragment_no, sequence_no, airway_id")
const routeProcedure = db.prepare("SELECT * FROM approach WHERE approach_id = ?")
const routeProcedureFixes = db.prepare("SELECT * FROM approach_leg WHERE approach_id = ? ORDER BY approach_leg_id")
const routeTransitions = db.prepare("SELECT * FROM transition WHERE approach_id = ? ORDER BY transition_id")
const routeTransitionLegs = db.prepare("SELECT * FROM transition_leg WHERE transition_id = ? ORDER BY transition_leg_id")
const boundary = db.prepare("SELECT * FROM boundary WHERE boundary_id = ?")
const ils = db.prepare("SELECT * FROM ils WHERE loc_runway_end_id = ?")

const EARTH_RADIUS_NM = 3440.065

function distanceNm(lat1, lon1, lat2, lon2) {
    const toRad = (deg) => deg * Math.PI / 180
    const dLat = toRad(lat2 - lat1)
    const dLon = toRad(lon2 - lon1)
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
    return EARTH_RADIUS_NM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function searchWaypointNearby(lat, lon, radiusNm, per_page = 50, page = 1) {
    const pag = pagination(per_page, page)

    const latDelta = (radiusNm / EARTH_RADIUS_NM) * (180 / Math.PI)
    const cosLat = Math.cos(lat * Math.PI / 180)
    const lonDelta = cosLat === 0 ? 180 : latDelta / cosLat

    const minLat = Math.max(-90, lat - latDelta)
    const maxLat = Math.min(90, lat + latDelta)
    const lonMin = lon - lonDelta
    const lonMax = lon + lonDelta

    const distanceExpr = `(${EARTH_RADIUS_NM} * 2 * asin(sqrt(` +
        `pow(sin((laty - ?) * pi() / 180.0 / 2.0), 2) + ` +
        `cos(? * pi() / 180.0) * cos(laty * pi() / 180.0) * ` +
        `pow(sin((lonx - ?) * pi() / 180.0 / 2.0), 2)` +
        `)))`

    let sql = "SELECT * FROM waypoint WHERE nav_id IS NULL AND laty BETWEEN ? AND ? AND ("
    const params = [minLat, maxLat]

    if (lonMin < -180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin + 360, lonMax)
    } else if (lonMax > 180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin, lonMax - 360)
    } else {
        sql += "lonx BETWEEN ? AND ?"
        params.push(lonMin, lonMax)
    }
    sql += `) AND ${distanceExpr} <= ?`
    params.push(lat, lat, lon, radiusNm)

    sql += ` ORDER BY ${distanceExpr} ASC`
    params.push(lat, lat, lon)

    sql += " LIMIT ? OFFSET ?"
    params.push(pag.per_page, pag.offset)

    return db.prepare(sql).all(...params)
}

function searchAllWaypointsNearby(lat, lon, radiusNm) {
    //const pag = pagination(per_page, page)

    const latDelta = (radiusNm / EARTH_RADIUS_NM) * (180 / Math.PI)
    const cosLat = Math.cos(lat * Math.PI / 180)
    const lonDelta = cosLat === 0 ? 180 : latDelta / cosLat

    const minLat = Math.max(-90, lat - latDelta)
    const maxLat = Math.min(90, lat + latDelta)
    const lonMin = lon - lonDelta
    const lonMax = lon + lonDelta

    const distanceExpr = `(${EARTH_RADIUS_NM} * 2 * asin(sqrt(` +
        `pow(sin((laty - ?) * pi() / 180.0 / 2.0), 2) + ` +
        `cos(? * pi() / 180.0) * cos(laty * pi() / 180.0) * ` +
        `pow(sin((lonx - ?) * pi() / 180.0 / 2.0), 2)` +
        `)))`

    let sql = "SELECT * FROM waypoint WHERE laty BETWEEN ? AND ? AND ("
    const params = [minLat, maxLat]

    if (lonMin < -180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin + 360, lonMax)
    } else if (lonMax > 180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin, lonMax - 360)
    } else {
        sql += "lonx BETWEEN ? AND ?"
        params.push(lonMin, lonMax)
    }
    sql += `) AND ${distanceExpr} <= ?`
    params.push(lat, lat, lon, radiusNm)

    sql += ` ORDER BY ${distanceExpr} ASC`
    params.push(lat, lat, lon)

    return db.prepare(sql).all(...params)
}

function searchNdbNearby(lat, lon, radiusNm, per_page = 50, page = 1) {
    const pag = pagination(per_page, page)

    const latDelta = (radiusNm / EARTH_RADIUS_NM) * (180 / Math.PI)
    const cosLat = Math.cos(lat * Math.PI / 180)
    const lonDelta = cosLat === 0 ? 180 : latDelta / cosLat

    const minLat = Math.max(-90, lat - latDelta)
    const maxLat = Math.min(90, lat + latDelta)
    const lonMin = lon - lonDelta
    const lonMax = lon + lonDelta

    const distanceExpr = `(${EARTH_RADIUS_NM} * 2 * asin(sqrt(` +
        `pow(sin((laty - ?) * pi() / 180.0 / 2.0), 2) + ` +
        `cos(? * pi() / 180.0) * cos(laty * pi() / 180.0) * ` +
        `pow(sin((lonx - ?) * pi() / 180.0 / 2.0), 2)` +
        `)))`

    let sql = "SELECT * FROM ndb WHERE laty BETWEEN ? AND ? AND ("
    const params = [minLat, maxLat]

    if (lonMin < -180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin + 360, lonMax)
    } else if (lonMax > 180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin, lonMax - 360)
    } else {
        sql += "lonx BETWEEN ? AND ?"
        params.push(lonMin, lonMax)
    }
    sql += `) AND ${distanceExpr} <= ?`
    params.push(lat, lat, lon, radiusNm)

    sql += ` ORDER BY ${distanceExpr} ASC`
    params.push(lat, lat, lon)

    sql += " LIMIT ? OFFSET ?"
    params.push(pag.per_page, pag.offset)

    return db.prepare(sql).all(...params)
}

function searchVorNearby(lat, lon, radiusNm, per_page = 50, page = 1) {
    const pag = pagination(per_page, page)

    const latDelta = (radiusNm / EARTH_RADIUS_NM) * (180 / Math.PI)
    const cosLat = Math.cos(lat * Math.PI / 180)
    const lonDelta = cosLat === 0 ? 180 : latDelta / cosLat

    const minLat = Math.max(-90, lat - latDelta)
    const maxLat = Math.min(90, lat + latDelta)
    const lonMin = lon - lonDelta
    const lonMax = lon + lonDelta

    const distanceExpr = `(${EARTH_RADIUS_NM} * 2 * asin(sqrt(` +
        `pow(sin((laty - ?) * pi() / 180.0 / 2.0), 2) + ` +
        `cos(? * pi() / 180.0) * cos(laty * pi() / 180.0) * ` +
        `pow(sin((lonx - ?) * pi() / 180.0 / 2.0), 2)` +
        `)))`

    let sql = "SELECT * FROM vor WHERE laty BETWEEN ? AND ? AND ("
    const params = [minLat, maxLat]

    if (lonMin < -180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin + 360, lonMax)
    } else if (lonMax > 180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin, lonMax - 360)
    } else {
        sql += "lonx BETWEEN ? AND ?"
        params.push(lonMin, lonMax)
    }
    sql += `) AND ${distanceExpr} <= ?`
    params.push(lat, lat, lon, radiusNm)

    sql += ` ORDER BY ${distanceExpr} ASC`
    params.push(lat, lat, lon)

    sql += " LIMIT ? OFFSET ?"
    params.push(pag.per_page, pag.offset)

    return db.prepare(sql).all(...params)
}

function requestMetadata() {
    return metadata.get()
}

function getWaypoint(ident, region) {
    return waypoint.get(ident, region)
}

function getWaypointById(id) {
    return waypointid.get(id)
}

function searchWaypoint(filter = {}, per_page = 50, page = 1) {
    const cond = []
    const params = []

    if (filter.ident) {
        cond.push(`ident LIKE ?`)
        params.push(`%${filter.ident}%`)
    }

    if (filter.region) {
        cond.push(`region LIKE ?`)
        params.push(`${filter.region}`)
    }

    if (filter.type) {
        cond.push(`type LIKE ?`)
        params.push(`${filter.type}`)
    }

    let sql = "SELECT * FROM waypoint"
    if (cond.length > 0) {
        sql += ` WHERE ` + cond.join(' AND ')
    }

    sql += ` AND nav_id IS NULL`

    pag = pagination(per_page, page)
    sql += ` LIMIT ? OFFSET ?`
    params.push(pag.per_page, pag.offset)

    const stmt = db.prepare(sql)
    return stmt.all(...params)
}

function getVor(ident, region) {
    return vor.get(ident, region)
}

function getNdb(ident, region) {
    return ndb.get(ident, region)
}

function searchNdb(filter = {}, per_page = 50, page = 1) {
    const cond = []
    const params = []

    if (filter.name && filter.ident) {
        cond.push(`(name LIKE ? OR ident LIKE ?)`)
        params.push(`%${filter.name}%`)
        params.push(`%${filter.ident}%`)
    } else if (filter.name) {
        cond.push(`name LIKE ?`)
        params.push(`%${filter.name}%`)
    } else {
        cond.push(`ident LIKE ?`)
        params.push(`%${filter.ident}%`)
    }

    if (filter.region) {
        cond.push(`region LIKE ?`)
        params.push(`${filter.region}`)
    }

    if (filter.type) {
        cond.push(`type LIKE ?`)
        params.push(`${filter.type}`)
    }

    let sql = "SELECT * FROM ndb"
    if (cond.length > 0) {
        sql += " WHERE " + cond.join(" AND ")
    }

    let pag = pagination(per_page, page)
    sql += " LIMIT ? OFFSET ?"
    params.push(pag.per_page, pag.offset)
    console.log(sql)
    const stmt = db.prepare(sql)
    return stmt.all(...params)
}

function searchVor(filter = {}, per_page = 50, page = 1) {
    const cond = []
    const params = []

    if (filter.name && filter.ident) {
        cond.push(`(name LIKE ? OR ident LIKE ?)`)
        params.push(`%${filter.name}%`)
        params.push(`%${filter.ident}%`)
    } else if (filter.name) {
        cond.push(`name LIKE ?`)
        params.push(`%${filter.name}%`)
    } else {
        cond.push(`ident LIKE ?`)
        params.push(`%${filter.ident}%`)
    }

    if (filter.region) {
        cond.push(`region LIKE ?`)
        params.push(`${filter.region}`)
    }

    if (filter.type) {
        cond.push(`type LIKE ?`)
        params.push(`${filter.type}`)
    }

    let sql = "SELECT * FROM vor"
    if (cond.length > 0) {
        sql += " WHERE " + cond.join(" AND ")
    }

    let pag = pagination(per_page, page)
    sql += " LIMIT ? OFFSET ?"
    params.push(pag.per_page, pag.offset)

    const stmt = db.prepare(sql)
    return stmt.all(...params)
}

function getAirwayFragment(ident, frag = 1) {
    return airwayFrag.all(ident, frag)
}

function getAirway(ident) {
    return airway.all(ident)
}

function searchAirways(filter = {}, per_page = 50, page = 1) {
    let comp = []
    let param = []

    if (filter.name) {
        comp.push(`airway_name LIKE ?`)
        param.push(`%${filter.name}%`)
    }

    if (filter.type) {
        comp.push(`airway_type LIKE ?`)
        param.push(filter.type)
    }

    if (filter.fragment) {
        comp.push(`airway_fragment_no = ?`)
        param.push(filter.fragment)
    }

    let sql = "WITH RankedMatches AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY airway_name, airway_fragment_no ORDER BY airway_id ASC) AS rn FROM airway) SELECT * FROM RankedMatches WHERE rn=1"
    if (comp.length > 0) {
        sql += " AND " + comp.join(" AND ")
    }

    sql += " LIMIT ? OFFSET ?"
    let pag = pagination(per_page, page)
    param.push(per_page, pag.offset)
    
    const stmt = db.prepare(sql)
    return stmt.all(...param)
}

function searchAirwaysByWaypointId(id) {
    return airwayByWaypointId.all(id, id)
}

function searchAirwaysNearby(lat, lon, rad, per_page = 50, page = 1) {
    const pag = pagination(per_page, page)
    const latDelta = (rad / EARTH_RADIUS_NM) * (180 / Math.PI)
    const cosLat = Math.cos(lat * Math.PI / 180)
    const lonDelta = cosLat === 0 ? 180 : latDelta / cosLat
    const minLat = Math.max(-90, lat - latDelta)
    const maxLat = Math.min(90, lat + latDelta)
    const lonMin = lon - lonDelta
    const lonMax = lon + lonDelta

    const distanceExpr = `(${EARTH_RADIUS_NM} * 2 * asin(sqrt(` +
        `pow(sin((laty - ?) * pi() / 180.0 / 2.0), 2) + ` +
        `cos(? * pi() / 180.0) * cos(laty * pi() / 180.0) * ` +
        `pow(sin((lonx - ?) * pi() / 180.0 / 2.0), 2)` +
        `)))`

    let sql = `WITH NearbyWaypoints AS (
        SELECT waypoint_id FROM waypoint WHERE laty BETWEEN ? AND ? AND (`
    const params = [minLat, maxLat]

    if (lonMin < -180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin + 360, lonMax)
    } else if (lonMax > 180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin, lonMax - 360)
    } else {
        sql += "lonx BETWEEN ? AND ?"
        params.push(lonMin, lonMax)
    }

    sql += `) AND ${distanceExpr} <= ?
    ), AirwayMatches AS (
        SELECT airway.* FROM airway JOIN NearbyWaypoints ON airway.from_waypoint_id = NearbyWaypoints.waypoint_id
        UNION
        SELECT airway.* FROM airway JOIN NearbyWaypoints ON airway.to_waypoint_id = NearbyWaypoints.waypoint_id
    ), RankedMatches AS (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY airway_name, airway_fragment_no ORDER BY airway_id ASC) AS rn
        FROM AirwayMatches
    )
    SELECT * FROM RankedMatches WHERE rn = 1 ORDER BY airway_name, airway_fragment_no LIMIT ? OFFSET ?`
    params.push(lat, lat, lon, rad, pag.per_page, pag.offset)

    return db.prepare(sql).all(...params)
}

function searchAirport(filter = {}, per_page = 50, page =1) {
    const cond = []
    const params = []

    if (filter.ident) {
        cond.push("ident LIKE ?")
        params.push(filter.ident)
    }

    if (filter.city) {
        cond.push("city LIKE ?")
        params.push(`%${filter.city}%`)
    }

    if (filter.name) {
        cond.push("name LIKE ?")
        params.push(`%${filter.name}%`)
    }

    if (filter.region) {
        cond.push("region LIKE ?")
        params.push(filter.region)
    }

    let pag = pagination(per_page, page)
    let sql = "SELECT * FROM airport"
    if (cond.length > 0) sql += " WHERE " + cond.join(" AND ");
    
    sql += " LIMIT ? OFFSET ?"
    params.push(pag.per_page, pag.offset)

    return db.prepare(sql).all(...params)
}

function searchAirportNearby(lat, lon, radiusNm, per_page = 50, page = 1) {
    const pag = pagination(per_page, page)
    const latDelta = (radiusNm / EARTH_RADIUS_NM) * (180 / Math.PI)
    const cosLat = Math.cos(lat * Math.PI / 180)
    const lonDelta = cosLat === 0 ? 180 : latDelta / cosLat
    const minLat = Math.max(-90, lat - latDelta)
    const maxLat = Math.min(90, lat + latDelta)
    const lonMin = lon - lonDelta
    const lonMax = lon + lonDelta

    const distanceExpr = `(${EARTH_RADIUS_NM} * 2 * asin(sqrt(` +
        `pow(sin((laty - ?) * pi() / 180.0 / 2.0), 2) + ` +
        `cos(? * pi() / 180.0) * cos(laty * pi() / 180.0) * ` +
        `pow(sin((lonx - ?) * pi() / 180.0 / 2.0), 2)` +
        `)))`

    let sql = "SELECT * FROM airport WHERE laty BETWEEN ? AND ? AND ("
    const params = [minLat, maxLat]

    if (lonMin < -180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin + 360, lonMax)
    } else if (lonMax > 180) {
        sql += "lonx >= ? OR lonx <= ?"
        params.push(lonMin, lonMax - 360)
    } else {
        sql += "lonx BETWEEN ? AND ?"
        params.push(lonMin, lonMax)
    }

    sql += `) AND ${distanceExpr} <= ? ORDER BY ${distanceExpr} ASC LIMIT ? OFFSET ?`
    params.push(lat, lat, lon, radiusNm, lat, lat, lon, pag.per_page, pag.offset)

    return db.prepare(sql).all(...params)
}

function getAirport(ident) {
    return airport.get(ident)
}

function getAirportById(id) {
    return airportById.get(id)
}

function getFrequencies(ident) {
    let airport = getAirport(ident)
    if (!airport) return null
    return frequencies.all(airport.airport_id)
}

function getTaxiPath(ident) {
    let airport = getAirport(ident)
    if (!airport) return null
    return taxipath.all(airport.airport_id)
}

function getRunways(ident) {
    let airport = getAirport(ident)
    if (!airport) return null
    return runway.all(airport.airport_id)
}

function getRunwayEnd(id) {
    return runwayEnd.get(id)
}

function getRunwayEndByRunwayId(id) {
    let rw = runwayId.get(id)
    if (!rw) return null
    return {
        primary: getRunwayEnd(rw.primary_end_id),
        secondary: getRunwayEnd(rw.secondary_end_id)
    }
}

function searchProcedures(filter = {}, per_page = 50, page = 1) {
    let pag = pagination(per_page, page)
    let cond = []
    let param = []

    if (filter.ident) {
        cond.push("airport_ident LIKE ?")
        param.push(filter.ident)
    }

    if (filter.name) {
        cond.push("(arinc_name LIKE ? OR fix_ident LIKE ?)")
        param.push(`%${filter.name}%`, `%${filter.name}%`)
    }

    if (filter.type) {
        if (filter.type.toUpperCase() == "SID") {
            cond.push("suffix LIKE 'D'")
        } else if (filter.type.toUpperCase() == "STAR") {
            cond.push("suffix LIKE 'A'")
        } else {
            cond.push("(NOT suffix LIKE 'A' AND NOT suffix LIKE 'D')")
        }
    }

    if (filter.runway) {
        cond.push("runway_name LIKE ?")
        param.push(filter.runway)
    }

    sql = "SELECT * FROM approach"
    if (cond.length > 0) sql += " WHERE " + cond.join(" AND ")
    sql += " LIMIT ? OFFSET ?"
    param.push(pag.per_page, pag.offset)
    console.log(sql)
    return db.prepare(sql).all(...param)
}

function getProcedure(ident, id) {
    let proc = procedure.get(id, ident)
    if (!proc) return null
    let fixes = procedureFix.all(proc.approach_id)
    return {
        procedure: proc,
        fixes: fixes
    }
}

function pagination(per_page = 50, page = 1) {
    per_page = Number(per_page)
    if (!Number.isFinite(per_page)) per_page = 50
    per_page = Math.max(per_page, 1)
    per_page = Math.min(per_page, 100)

    page = Number(page)
    if (!Number.isFinite(page) || page < 1) page = 1

    return {
        per_page: per_page,
        page: page,
        offset: per_page * (page - 1)
    }
}

function getTransitions(approach_id) {
    return transition.all(approach_id)
}

function getTransitionLegs(transition_id) {
    return transitionLeg.all(transition_id)
}

function getRouteWaypoints(ident, region) {
    return region ? routeWaypointByRegion.all(ident, region) : routeWaypoints.all(ident)
}

function getRouteProcedures(airportIdent, name, suffix) {
    return routeProcedures.all(airportIdent, name, suffix)
}

function getRouteProceduresByName(name, suffix) {
    return routeProceduresByName.all(name, suffix)
}

function getRouteRunwayEnds(airportIdent) {
    return routeRunwayEnds.all(airportIdent)
}

function getRouteAirway(name) {
    return routeAirway.all(name)
}

function getRouteProcedure(approachId) {
    const row = routeProcedure.get(approachId)
    if (!row) return null
    return {
        procedure: row,
        fixes: routeProcedureFixes.all(approachId),
        transitions: routeTransitions.all(approachId).map(item => ({
            ...item,
            legs: routeTransitionLegs.all(item.transition_id)
        }))
    }
}

function getBoundary(id) {
    return boundary.get(id)
}

function searchBoundaryNearby(lat, lon, radiusNm, per_page = 50, page = 1) {
    const pag = pagination(per_page, page)
    const latDelta = radiusNm / 60
    const cosLat = Math.cos(lat * Math.PI / 180)
    const lonDelta = cosLat === 0 ? 180 : Math.min(180, latDelta / cosLat)
    const minLat = Math.max(-90, lat - latDelta)
    const maxLat = Math.min(90, lat + latDelta)
    const minLon = lon - lonDelta
    const maxLon = lon + lonDelta

    let sql = "SELECT * FROM boundary WHERE min_laty <= ? AND max_laty >= ? AND "
    const params = [maxLat, minLat]
    if (minLon < -180) {
        sql += "(max_lonx >= ? OR min_lonx <= ?)"
        params.push(minLon + 360, maxLon)
    } else if (maxLon > 180) {
        sql += "(max_lonx >= ? OR min_lonx <= ?)"
        params.push(minLon, maxLon - 360)
    } else {
        sql += "min_lonx <= ? AND max_lonx >= ?"
        params.push(maxLon, minLon)
    }

    const rows = db.prepare(sql).all(...params).map(row => {
        const geometry = row.geometry
        const points = []
        const count = geometry.readUInt32BE(0)
        for (let i = 0; i < count; i++) {
            points.push([geometry.readFloatBE(4 + i * 8), geometry.readFloatBE(8 + i * 8)])
        }

        let inside = false
        let minDistance = Infinity
        const cosLatRad = Math.cos(lat * Math.PI / 180)
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const [xi, yi] = points[i]
            const [xj, yj] = points[j]
            if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside

            const x1 = (xi - lon) * cosLatRad * 60
            const y1 = (yi - lat) * 60
            const x2 = (xj - lon) * cosLatRad * 60
            const y2 = (yj - lat) * 60
            const dx = x2 - x1
            const dy = y2 - y1
            const t = Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / (dx * dx + dy * dy || 1)))
            minDistance = Math.min(minDistance, Math.hypot(x1 + t * dx, y1 + t * dy))
        }

        const distance = inside ? 0 : minDistance
        return distance <= radiusNm ? { ...row, distance_nm: distance } : null
    }).filter(Boolean).sort((a, b) => a.distance_nm - b.distance_nm || a.boundary_id - b.boundary_id)

    return rows.slice(pag.offset, pag.offset + pag.per_page)
}

function searchBoundary(filter = {}, per_page = 50, page = 1) {
    let cond = []
    let param = []

    if (filter.name) {
        cond.push("name LIKE ?")
        param.push(`%${filter.name}%`)
    }
    if (filter.type) {
        cond.push("type LIKE ?")
        param.push(filter.type)
    }

    sql = "SELECT * FROM boundary"
    if (cond.length > 0) sql += " WHERE " + cond.join(" AND ")
    
    let pag = pagination(per_page, page)
    sql += " LIMIT ? OFFSET ?"
    param.push(pag.per_page, pag.offset)

    return db.prepare(sql).all(...param)
}

function getIls(end_id) {
    return ils.get(end_id)
}

module.exports = {
    getRouteWaypoints,
    getRouteProcedures,
    getRouteProceduresByName,
    getRouteRunwayEnds,
    getRouteAirway,
    getRouteProcedure,
    requestMetadata,
    searchWaypoint,
    searchWaypointNearby,
    getWaypoint,
    getWaypointById,
    getNdb,
    getVor,
    searchNdb,
    searchNdbNearby,
    searchVor,
    searchVorNearby,
    getAirway,
    getAirwayFragment,
    searchAirways,
    searchAirwaysNearby,
    searchAllWaypointsNearby,
    searchAirwaysByWaypointId,
    getAirport,
    searchAirport,
    searchAirportNearby,
    getFrequencies,
    getAirportById,
    getTaxiPath,
    getRunways,
    getRunwayEndByRunwayId,
    getRunwayEnd,
    searchProcedures,
    getProcedure,
    getTransitions,
    getTransitionLegs,
    getBoundary,
    searchBoundary,
    searchBoundaryNearby,
    getIls,
    pagination
}