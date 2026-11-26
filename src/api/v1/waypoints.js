const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, searchWaypointNearby } = database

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
                status(res, 400, "Invalid nearby search params. Please fill all required params: lat, lon, radius. Please notice that lat must be between -90 and 90, lon between -180 and 180, and radius must be greater than 0 (nautical miles)")
                return;
            }

            const pag = pagination(query.per_page, query.page)
            const rows = searchWaypointNearby(lat, lon, radius, pag.per_page, pag.page)
            const srows = []
            rows.forEach(element => {
                srows.push(standardization(endpoint_url, element))
            });
            out.data = srows;
            out.pagination = pag;
        } else if (z[1]) {
            let row = database.getWaypoint(z[1], z[0]);
            if (!row) {
                status(res, 404, `There is no waypoint named ${z[1]} in region ${z[0]}`)
                return
            }
            out.data = standardization(endpoint_url,row)
        } else {
            let rows = database.searchWaypoint({ident: query.name, region: z[0], type: query.type}, query.per_page, query.page)
            let srows = []
            rows.forEach(element => {
                srows.push(standardization(endpoint_url, element))
            });
            out.data = srows;
            out.pagination = pagination(query.per_page, query.page);
        }
    } else {
        let rows = database.searchWaypoint({ident: query.name, region: query.region, type: query.type}, query.per_page, query.page)
        let srows = []
            rows.forEach(element => {
                srows.push(standardization(endpoint_url, element))
            });
        out.data = srows;
        out.pagination = pagination(query.per_page, query.page);
    }
    out.response = ok()
    res.status(200).json(out)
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