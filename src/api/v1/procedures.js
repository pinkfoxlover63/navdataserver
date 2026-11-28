const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, searchProcedures, getProcedure, getWaypoint, getRunwayEnd, getAirport, getTransitions, getTransitionLegs } = database

function request(req, res) {
    // <airport>/<procedure_id>
    // <airport>?name=&type=[sid, star, app]&runway=
    // ?name=&type=[sid, star, app]&runway=
    let query = req.query
    let data = req.params.data
    let endpoint_url = req.host + `/api/${req.params.version}/${req.params.endpoint}/`;
    let out = {}
    if (data) {
        let z = data.split("/")
        if (z[1]) {
            // exact procedures
            let proc = getProcedure(z[0], z[1])
            if (!proc) {
                status(res, 404, `There is no procedure with id ${z[1]}`)
                return
            }
            out.data = standardizationFix(endpoint_url, proc)
        } else {
            let rows = searchProcedures({ident: z[0], type: query.type, runway: query.runway, name: query.name}, query.per_page, query.page)
            let srows = []
            rows.forEach(e => srows.push(standardization(endpoint_url, e)))
            out.data = srows
            out.pagination = pagination(query.per_page, query.page)
        }
    } else {
        let rows = searchProcedures({ident: query.airport, type: query.type, runway: query.runway, name: query.name}, query.per_page, query.page)
        let srows = []
        rows.forEach(e => srows.push(standardization(endpoint_url, e)))
        out.data = srows
        out.pagination = pagination(query.per_page, query.page)
    }
    out.response = ok()
    res.status(200).json(out)
}

function standardization(endpoint_url, row) {
    let proc_type
    if (row.suffix == "A") proc_type = "STAR";
    else if (row.suffix == "D") proc_type = "SID";
    else proc_type = "APR"

    let data = {
        name: (row.suffix != "A" && row.suffix != "D") ? `${row.arinc_name}` : row.fix_ident,
        type: row.type,
        runway: row.runway_name,
        procedure_type: proc_type,
        altitude: row.altitude,
        heading: row.heading,
        missed_altitude: row.missed_altitude,
        metadata: {
            id: row.approach_id,
            url: endpoint_url + `${row.airport_ident}/${row.approach_id}`
        }
    }
    return data
}

function standardizationWp(row) {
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
    data.coordinates = {
        lon: data.longtitude,
        lat: data.latitude
    }
    return data;
}

function standardizationLegs(proc, e) {
    let leg = {
        is_missed: Boolean(e.is_missed),
        type: e.type,
        alt_descriptor: e.alt_descriptor,
        turn_direction: e.turn_direction,
        is_flyover: Boolean(e.is_flyover),
        is_true_course: Boolean(e.is_true_course),
        course: e.course,
        distance: e.distance,
        time: e.time,
        theta: e.theta,
        rho: e.rho,
        altitude1: e.altitude1,
        altitude2: e.altitude2,
        speed_limit_type: e.speed_limit_type,
        speed_limit: e.speed_limit,
        vertical_angle: e.vertical_angle
    }
    
    if (e.fix_ident) {
        let wp = getWaypoint(e.fix_ident, e.fix_region)
        let swp;
        if (wp) {
            swp = standardizationWp(wp)
        } else {
            let endrw = getRunwayEnd(proc.runway_end_id)
            swp = {
                ident: e.fix_ident,
                latitude: endrw.laty,
                longtitude: endrw.lonx,
                region: e.fix_region,
                type: "R",
                mag_var: null,
                is_artificial: true,
                is_airport_link: true,
                airport: {
                    id: getAirport(proc.airport_ident).airport_id,
                    ident: proc.airport_ident
                },
                coordinates: {
                    lat: endrw.laty,
                    lon: endrw.lonx
                }
            }
        }
        leg.fix_information = swp
    }
    return leg
}

function standardizationFix(endpoint_url, data) {
    let proc = data.procedure
    let fixes = data.fixes

    //console.log(data)
    let dat = {
        name: (proc.suffix != "A" && proc.suffix != "D") ? `${proc.arinc_name}` : proc.fix_ident,
        type: proc.type,
        altitude: proc.altitude,
        heading: proc.heading,
        missed_altitude: proc.missed_altitude,
    }

    let legs = []
    fixes.forEach(e => {
        let leg = standardizationLegs(proc, e)
        legs.push(leg)
    })
    dat.legs = legs

    let transition = getTransitions(proc.approach_id)

    let transitions = []
    if (transition.length > 0) {
        transition.forEach(e => {
            let transitionLegs = getTransitionLegs(e.transition_id)
            let trans_data = {
                ident: e.fix_ident,
                type: e.type,
                altitude: e.altitude,
            }
            if (e.dme_ident) {
                trans_data.dme = {
                    ident: e.dme_ident,
                    region: e.dme_region,
                    radial: e.dme_radial,
                    distance: e.dme_distance
                }
            }
            let trans_leg = []
            transitionLegs.forEach(e1 => {
                trans_leg.push(standardizationLegs(proc, e1))
            })
            trans_data.legs = trans_leg
            transitions.push(trans_data)
        })
    }
    dat.transitions = transitions
    return dat
}

module.exports = {
    request,
    standardization
}