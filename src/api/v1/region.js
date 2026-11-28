const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, getBoundary, searchBoundary, getBoundaryNearby} = database

function request(req, res) {
    
    let query = req.query
    let data = req.params.data
    let endpoint_url = req.host + `/api/${req.params.version}/${req.params.endpoint}/`;
    let out = {}
    if (data) {
        if (data == 'nearby') {

        } else {
            let row = getBoundary(data)
            if (!row) {
                status(res, 404, `There is no region with id ${data}`)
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