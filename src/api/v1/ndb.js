const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, searchNdb, searchNdbNearby, getNdb } = database

function request(req, res) {
    
    let query = req.query
    let data = req.params.data
    let endpoint_url = req.host + `/api/${req.params.version}/${req.params.endpoint}/`;
    let out = {}
    
    if (data) {
        let z = data.split("/")
        if (z[0]=='nearby') {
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
            const rows = searchNdbNearby(lat, lon, radius, pag.per_page, pag.page)
            out.data = rows.map(row => standardization(endpoint_url, row))
            out.pagination = pag
        } else if (z[1]) {
            //specific ndb
            let row = getNdb(z[1], z[0])
            if (!row) {
                status(res, 404, `There is no NDB named ${z[1]} in region ${z[0]}`)
                return
            }
            out.data = standardization(endpoint_url, row)
        } else {
            //search in region
            let rows = searchNdb({name: query.name, ident: query.ident, region: z[0], type: query.type}, query.per_page, query.page)
            let srows = []
            rows.forEach(e => srows.push(standardization(endpoint_url, e)))
            out.data = srows
            out.pagination = pagination(query.per_page, query.page)
        }
    } else {
        //use query
        let rows = searchNdb({name: query.name, ident: query.ident, region: query.region, type: query.type}, query.per_page, query.page)
            let srows = []
            rows.forEach(e => srows.push(standardization(endpoint_url, e)))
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
        region: row.region,
        is_airport_link: row.airport_id ? true : false,
        type: row.type,
        frequency: row.frequency,
        range: row.range,
        mag_var: row.mag_var,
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
        id: row.ndb_id,
        url: endpoint_url + `${row.region}/${row.ident}`
    }
    return data
}

module.exports = {
    request
}