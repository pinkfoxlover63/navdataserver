const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, getAirport, searchAirport, searchAirportNearby } = database

function request(req, res) {
    
    let query = req.query
    let data = req.params.data
    let endpoint_url = req.host + `/api/${req.params.version}/${req.params.endpoint}/`;
    let out = {}
    if (data) {
        if (data == "nearby") {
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
            const rows = searchAirportNearby(lat, lon, radius, pag.per_page, pag.page)
            out.data = rows.map(row => standardization(endpoint_url, row))
            out.pagination = pag
        } else {
            let row = getAirport(data)
            if (!row) {
                status(res, 404, `There is no airport with ident ${data}`)
                return
            }
            out.data = standardization(endpoint_url, row)
        }
    } else {
        let rows = searchAirport({name: query.name, city: query.city, ident: query.ident, region: query.region}, query.per_page, query.page)
        let srows = []
        rows.forEach(e=>srows.push(standardization(endpoint_url, e)))
        out.data = srows
        out.pagination = pagination(query.per_page, query.page)
    }
    out.response = ok()
    res.status(200).json(out)
}

function standardization(endpoint_url, row) {
    let data = {
        ident: row.ident,
        name: row.name,
        city: row.city,
        state: row.state,
        country: row.country,
        region: row.region,
        frequencies: endpoint_url.replace("airports", "frequencies") + row.ident,
        taxi_path: endpoint_url.replace("airports", "taxipath") + row.ident,
        runway: endpoint_url.replace("airports", "runway") + row.ident,
        is_closed: Boolean(row.is_closed),
        is_military: Boolean(row.is_military),
        altitude: row.altitude,
        longtitude: row.lonx,
        latitude: row.laty,
        mag_var: row.mag_var,
        coordinates: {
            lon: row.lonx,
            lat: row.laty
        },
        metadata: {
            id: row.airport_id,
            url: endpoint_url + row.ident
        }
    }
    return(data)
}

module.exports = {
    request,
    standardization
}