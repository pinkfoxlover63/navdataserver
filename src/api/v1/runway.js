const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, getRunways, getAirport, getRunwayEndByRunwayId } = database

function request(req, res) {
    
    let query = req.query
    let data = req.params.data
    let endpoint_url = req.host + `/api/${req.params.version}/${req.params.endpoint}/`;
    let out = {}
    if (data) {
        let airport = getAirport(data)
        if (!airport) {
            status(res, 404, `There is no airport with ident ${data}`)
            return
        }
        let rows = getRunways(airport.ident)
        let srows = []
        rows.forEach(e => srows.push(standardization(e)))
        let responseData = {
            airport_ident: airport.ident,
            runways: srows
        }
        out.data = responseData
        out.response = ok()
        res.status(200).json(out)
    } else {
        status(res, 400, "Plese specify an airport ident")
    }
}

function standardization(row) {
    let ends = getRunwayEndByRunwayId(row.runway_id)
    let end_data = {
        primary: {
            name: ends.primary.name,
            offset_threshold: ends.primary.offset_threshold,
            blast_pad: ends.primary.blast_pad,
            overrun: ends.primary.overrun,
            has_closed_markings: Boolean(ends.primary.has_closed_markings),
            has_stol_markings: Boolean(ends.primary.has_stol_markings),
            is_takeoff: Boolean(ends.primary.is_takeoff),
            is_landing: Boolean(ends.primary.is_landing),
            is_pattern: ends.primary.is_pattern,
            approach_light: ends.primary.app_light_system_type,
            has_end_lights: Boolean(ends.primary.has_end_lights),
            has_reils: Boolean(ends.primary.has_reils),
            has_touchdown_lights: Boolean(ends.primary.has_touchdown_lights),
            ils_ident: ends.primary.ils_ident,
            heading: ends.primary.heading,
            altitude: ends.primary.altitude,
            longtitude: ends.primary.lonx,
            latitude: ends.primary.laty
        },
        secondary: {
            name: ends.secondary.name,
            offset_threshold: ends.secondary.offset_threshold,
            blast_pad: ends.secondary.blast_pad,
            overrun: ends.secondary.overrun,
            has_closed_markings: Boolean(ends.secondary.has_closed_markings),
            has_stol_markings: Boolean(ends.secondary.has_stol_markings),
            is_takeoff: Boolean(ends.secondary.is_takeoff),
            is_landing: Boolean(ends.secondary.is_landing),
            is_pattern: ends.secondary.is_pattern,
            approach_light: ends.secondary.app_light_system_type,
            has_end_lights: Boolean(ends.secondary.has_end_lights),
            has_reils: Boolean(ends.secondary.has_reils),
            has_touchdown_lights: Boolean(ends.secondary.has_touchdown_lights),
            ils_ident: ends.secondary.ils_ident,
            heading: ends.secondary.heading,
            altitude: ends.secondary.altitude,
            longtitude: ends.secondary.lonx,
            latitude: ends.secondary.laty
        },
    }
    end_data.primary.coordinates = {
        lon: end_data.primary.longtitude,
        lat: end_data.primary.latitude
    }

    end_data.secondary.coordinates = {
        lon: end_data.secondary.longtitude,
        lat: end_data.secondary.latitude
    }

    if (ends.primary.left_vasi_type) {
        if (!end_data.primary.vasi) end_data.primary.vasi = {}
        end_data.primary.vasi.left = {
            type: ends.primary.left_vasi_type,
            pitch: ends.primary.left_vasi_pitch
        }
    }
    if (ends.primary.right_vasi_type) {
        if (!end_data.primary.vasi) end_data.primary.vasi = {}
        end_data.primary.vasi.right = {
            type: ends.primary.right_vasi_type,
            pitch: ends.primary.right_vasi_pitch
        }
    }

    if (ends.secondary.left_vasi_type) {
        if (!end_data.secondary.vasi) end_data.secondary.vasi = {}
        end_data.secondary.vasi.left = {
            type: ends.secondary.left_vasi_type,
            pitch: ends.secondary.left_vasi_pitch
        }
    }
    if (ends.secondary.right_vasi_type) {
        if (!end_data.secondary.vasi) end_data.secondary.vasi = {}
        end_data.secondary.vasi.right = {
            type: ends.secondary.right_vasi_type,
            pitch: ends.secondary.right_vasi_pitch
        }
    }

    let data = {
        name: end_data.primary.name < end_data.secondary.name ? `${end_data.primary.name}/${end_data.secondary.name}` : `${end_data.secondary.name}/${end_data.primary.name}`,
        surface: row.surface,
        length: row.length,
        width: row.width,
        heading: row.heading,
        pattern_alititude: row.pattern_alititude,
        marking_flags: row.marking_flags,
        edge_light: row.edge_light,
        center_light: row.center_light,
        has_center_red: Boolean(row.has_center_red),
        p_longtitude: row.primary_lonx,
        p_latitude: row.primary_laty,
        s_longtitude: row.secondary_lonx,
        s_latitude: row.secondary_laty,
        altitude: row.altitude,
        longtitude: row.lonx,
        latitude: row.laty,
        coordinates: {
            primary: {
                longtitude: row.primary_lonx,
                latitude: row.primary_laty
            },
            secondary: {
                longtitude: row.secondary_lonx,
                latitude: row.secondary_laty
            },
            longtitude: row.lonx,
            latitude: row.laty
        },
        runway_end: end_data,

    }
    return data;
}

module.exports = {
    request
}