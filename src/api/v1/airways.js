const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, getAirway, getAirwayFragment, getWaypointById, searchAirways, searchAirwaysNearby} = database
const waypoints = require("./waypoints")

function request(req, res) {
    
    let query = req.query
    let data = req.params.data
    let endpoint_url = req.host + `/api/${req.params.version}/${req.params.endpoint}/`;
    let wp_ep_url = req.host + `/api/${req.params.version}/waypoints/`;
    let out = {}
    
    // data: <airway>/<fragment> or <airway>

    if (data) {
        let parts = data.split("/")
        if (parts[0]=="nearby") {
            // search waypoint nearby -> get waypoint id -> query airway by id
            const lat = Number(query.lat)
            const lon = Number(query.lon)
            const radius = Number(query.radius)

            if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
                !Number.isFinite(lon) || lon < -180 || lon > 180 ||
                !Number.isFinite(radius) || radius <= 0) {
                status(res, 400, "Invalid nearby search params. Please fill all required params: lat, lon, radius. Please notice that lat must be between -90 and 90, lon between -180 and 180, and radius must be greater than 0 (nautical miles)")
                return;
            }

            let rows = searchAirwaysNearby(lat, lon, radius, query.per_page, query.page)
            let srows = []
            rows.forEach(e => srows.push(standardization(endpoint_url, e)))
            let out = {
                data: srows,
                pagination: pagination(query.per_page, query.page),
                response: ok()
            }
            res.status(200).json(out)
        } else if (parts[1]) {
            // return airway fragment
            let airwayFragment = buildAirway(wp_ep_url, parts[0], parts[1])
            if (airwayFragment === 1) {
                status(res, 404, `There is no airway named ${parts[0]} with fragment ${parts[1]}`)
                return
            }
            res.status(200).json(airwayFragment)
        } else {
            // return all fragments
            let airwayFragment = buildAirway(wp_ep_url, parts[0])
            if (airwayFragment === 1) {
                status(res, 404, `There is no airway named ${parts[0]}`)
                return
            }
            res.status(200).json(airwayFragment)
        }
    } else {
        // search by query
        let rows = searchAirways({name: query.name, type: query.type, fragment: query.fragment}, query.per_page, query.page)
        let srows = []
        rows.forEach(e => srows.push(standardization(endpoint_url, e)))
        let out = {
            data: srows,
            response: ok(),
            pagination: pagination(query.per_page, query.page)
        }
        res.status(200).json(out)
    }
}


function buildAirway(ep_url, ident, specific_frag = 0) {
    let rows = getAirway(ident)
    if (rows.length == 0) return null
    let max_frag = rows[rows.length-1].airway_fragment_no

    if (specific_frag > max_frag) {
        return 1
    }

    let airway = {
        name: rows[0].airway_name,
        fragment_count: max_frag,
        fragments: []
    }

    if (specific_frag <= 0) {
        // build all
        for (z = 0; z < max_frag; z++) {
            let frag = buildAirwayFragment(ep_url, ident, z+1)
            if (frag === 1) {
                return 1
            }  else {
                airway.fragments.push(frag)
            }
            //console.log(z)
        }
        //console.log("build all")
    } else {
        // build frag
        let frag = buildAirwayFragment(ep_url, ident, specific_frag)
        if (frag === 1) {
            return 1
        } else {
            airway.fragments.push(frag)
        }
        //console.log("build one")
    }
    return airway;
}

function buildAirwayFragment(ep_url, ident, frag = 1) {
    let rows = getAirwayFragment(ident, frag)
    if (rows.length == 0) {
        return 1
    }
    let seq = []
    for (i = 0; i < rows.length; i++) {
        let frag = {
            sequence: i+1,
            waypoint: waypoints.standardization(ep_url, getWaypointById(rows[i].from_waypoint_id))
        }
        seq.push(frag)
    }
    let last_frag = {
        sequence: rows.length+1,
        waypoints: waypoints.standardization(ep_url, getWaypointById(rows[rows.length-1].to_waypoint_id))
    }
    seq.push(last_frag)

    for (i = 0; i < rows.length; i++) {
        seq[i+1].min_alt = rows[i].minimum_altitude
        seq[i+1].max_alt = rows[i].maximum_altitude
    }
    seq[0].min_alt = rows[0].minimum_altitude
    seq[0].max_alt = rows[0].maximum_altitude
    return {
        fragment: frag * 1,
        airway_type: rows[0].airway_type,
        sequences: seq
    }
}

function standardization(endpoint_url, row) {
    let data = {
        name: row.airway_name,
        type: row.airway_type,
        fragment: row.airway_fragment_no,
        metadata: {
            id: row.airway_id,
            url: endpoint_url + `${row.airway_name}/${row.airway_fragment_no}`
        }
    }
    return data
}



module.exports = {
    request
}