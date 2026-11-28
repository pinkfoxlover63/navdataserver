const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, getBoundary, searchBoundary, searchBoundaryNearby } = database

function request(req, res) {
    
    let query = req.query
    let data = req.params.data
    let endpoint_url = req.host + `/api/${req.params.version}/${req.params.endpoint}/`;
    let out = {}
    if (data) {
        if (data == 'nearby') {
            const lat = Number(query.lat)
            const lon = Number(query.lon)
            const radius = Number(query.radius)

            if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
                !Number.isFinite(lon) || lon < -180 || lon > 180 ||
                !Number.isFinite(radius) || radius <= 0) {
                status(res, 400, "Invalid nearby search params: lat must be between -90 and 90, lon between -180 and 180, and radius must be greater than 0 (nautical miles)")
                return
            }

            const pag = pagination(query.per_page, query.page)
            const rows = searchBoundaryNearby(lat, lon, radius, pag.per_page, pag.page)
            out.data = rows.map(row => ({ ...standardization(endpoint_url, row), distance_nm: row.distance_nm }))
            out.pagination = pag
        } else {
            const row = getBoundary(data)
            if (!row) {
                status(res, 404, `There is no region with id ${data}`)
                return
            }
            out.data = standardization(endpoint_url, row)
        }
    } else {
        let rows = searchBoundary({name: query.name, type: query.type}, query.per_page, query.page)
        let sr = []
        rows.forEach(e => sr.push(standardization(endpoint_url, e)))
        out.data = sr
        out.pagination = pagination(query.per_page, query.page)
    }
    out.response = ok()
    res.status(200).json(out)
}

function standardization(endpoint_url, row) {
    let data = {
        name: row.name,
        min_altitude: {
            type: row.min_altitude_type,
            altitude: row.min_altitude
        },
        max_altitude: {
            type: row.max_altitude_type,
            altitude: row.max_altitude
        },
        coordinates: {
            min: {
                lon: row.min_lonx,
                lat: row.min_laty
            },
            max: {
                lon: row.max_lonx,
                lat: row.max_laty
            }
        },
        geometry: row.geometry,
        url: endpoint_url + row.boundary_id
    }
    return data
}

module.exports = {
    request,
    standardization
}