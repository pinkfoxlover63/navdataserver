const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, searchVor, searchVorNearby, getVor } = database

function request(req, res) {
    const query = req.query
    const data = req.params.data
    const endpoint_url = req.host + `/api/${req.params.version}/${req.params.endpoint}/`
    const out = {}

    if (data) {
        const parts = data.split("/")
        if (parts[0] === "nearby") {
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
            const rows = searchVorNearby(lat, lon, radius, pag.per_page, pag.page)
            out.data = rows.map(row => standardization(endpoint_url, row))
            out.pagination = pag
        } else if (parts[1]) {
            const row = getVor(parts[1], parts[0])
            if (!row) {
                status(res, 404, `There is no VOR named ${parts[1]} in region ${parts[0]}`)
                return
            }
            out.data = standardization(endpoint_url, row)
        } else {
            const rows = searchVor({name: query.name, ident: query.ident, region: parts[0], type: query.type}, query.per_page, query.page)
            out.data = rows.map(row => standardization(endpoint_url, row))
            out.pagination = pagination(query.per_page, query.page)
        }
    } else {
        const rows = searchVor({name: query.name, ident: query.ident, region: query.region, type: query.type}, query.per_page, query.page)
        out.data = rows.map(row => standardization(endpoint_url, row))
        out.pagination = pagination(query.per_page, query.page)
    }

    out.response = ok()
    res.status(200).json(out)
}

function standardization(endpoint_url, row) {
    const data = {
        ident: row.ident,
        name: row.name,
        region: row.region,
        is_airport_link: row.airport_id ? true : false,
        type: row.type,
        frequency: row.frequency,
        channel: row.channel,
        range: row.range,
        mag_var: row.mag_var,
        dme_only: Boolean(row.dme_only),
        dme_altitude: row.dme_altitude,
        dme_coordinates: {
            lon: row.dme_lonx,
            lat: row.dme_laty
        },
        alt: row.altitude,
        longtitude: row.lonx,
        latitude: row.laty
    }
    if (data.is_airport_link) {
        data.airport = {
            id: row.airport_id,
            ident: row.airport_ident
        }
    }
    data.coordinates = {
        lon: row.lonx,
        lat: row.laty
    }
    data.metadata = {
        id: row.vor_id,
        url: endpoint_url + `${row.region}/${row.ident}`
    }
    return data
}

module.exports = {
    request
}
