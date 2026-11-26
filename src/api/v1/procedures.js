const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, searchWaypointNearby } = database

function request(req, res) {
    // <airport>/<procedure>
    // <airport>?name=&type=[sid, star, app]&runway=
    // ?name=&type=[sid, star, app]&runway=
    let query = req.query
    let data = req.params.data
    let endpoint_url = req.host + `/api/${req.params.version}/${req.params.endpoint}/`;
    let out = {}
    if (data) {
        let z = data.split("/")
    }
}

function standardization(endpoint_url, row) {
    let data = {
        ident: row.ident,
        latitude: row.laty,
        longtitude: row.lonx,
        region: row.region,
        type: row.type,
        mag_var: row.mag_var,
        is_artificial: row.artificial ? true : false,
        is_airport_link: row.airport_id ? true : false,
    }
    if (data.is_airport_link) {
        data.airport = {
            id: row.airport_id,
            ident: row.airport_ident
        }
    }
    data.metadata = {
        id: row.waypoint_id,
        url: endpoint_url + `${row.region}/${row.ident}`
    }
    data.coordinates = {
        lon: data.longtitude,
        lat: data.latitude
    }
    return data;
}

module.exports = {
    request,
    standardization
}