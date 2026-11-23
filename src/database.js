const Database = require("better-sqlite3")
const db = new Database('data/navdata.sqlite', {verbose: console.log})
db.pragma('journal_mode = WAL')

const metadata = db.prepare("SELECT * FROM metadata")
const waypoint = db.prepare("SELECT * FROM waypoint WHERE upper(ident) LIKE ? AND upper(region) LIKE ? AND nav_id IS NULL")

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

function requestMetadata() {
    return metadata.get()
}

function getWaypoint(ident, region) {
    return waypoint.get(ident, region)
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

module.exports = {
    requestMetadata,
    searchWaypoint,
    searchWaypointNearby,
    getWaypoint,
    pagination
}