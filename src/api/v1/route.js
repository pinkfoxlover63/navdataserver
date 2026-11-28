const { status, ok } = require("../../utils/response")
const database = require("../../database")
const { parseRoute } = require("../../utils/route")

function normalizeRunway(value) {
    if (!value) return null
    const match = /^(\d{1,2})([LCR]?)$/i.exec(value.trim())
    if (!match || Number(match[1]) < 1 || Number(match[1]) > 36) return undefined
    return `${match[1].padStart(2, "0")}${match[2].toUpperCase()}`
}

function standardizeProcedure(procedure) {
    return {
        name: procedure.procedure.fix_ident,
        type: procedure.procedure.suffix === "D" ? "SID" : "STAR",
        runway: procedure.procedure.runway_name,
        legs: procedure.fixes.map(leg => ({
            type: leg.type,
            fix: leg.fix_ident ? { ident: leg.fix_ident, region: leg.fix_region } : null,
            course: leg.course,
            distance: leg.distance,
            altitude1: leg.altitude1,
            altitude2: leg.altitude2
        })),
        transitions: (procedure.selectedTransition ? [procedure.selectedTransition] : []).map(transition => ({
            ident: transition.fix_ident,
            type: transition.type,
            legs: transition.legs.map(leg => ({
                type: leg.type,
                fix: leg.fix_ident ? { ident: leg.fix_ident, region: leg.fix_region } : null,
                course: leg.course,
                distance: leg.distance,
                altitude1: leg.altitude1,
                altitude2: leg.altitude2
            }))
        }))
    }
}

function request(req, res) {
    const { start, end, start_runway, end_runway, route } = req.query
    if (!start || !end || !route || !route.trim()) {
        status(res, 400, "Required query params: start and end must be airport identifiers, and route must contain route tokens (SID? FIX [AIRWAY FIX ...] STAR?)")
        return
    }
    if (!/^[A-Z0-9]{2,4}$/i.test(start) || !/^[A-Z0-9]{2,4}$/i.test(end)) {
        status(res, 400, "start and end must be 2-4 letter/digit airport identifiers")
        return
    }
    if (route.length > 1000 || route.trim().split(/\s+/).length > 100) {
        status(res, 400, "route must be at most 1000 characters and 100 space-separated tokens")
        return
    }

    const startAirport = database.getAirport(start.toUpperCase())
    const endAirport = database.getAirport(end.toUpperCase())
    if (!startAirport) {
        status(res, 404, `There is no airport with ident ${start.toUpperCase()}`)
        return
    }
    if (!endAirport) {
        status(res, 404, `There is no airport with ident ${end.toUpperCase()}`)
        return
    }

    const startRunway = normalizeRunway(start_runway)
    const endRunway = normalizeRunway(end_runway)
    if (start_runway && !startRunway) {
        status(res, 400, "start_runway must be a runway end from 1-36, optionally followed by L, C, or R (for example 09 or 27L)")
        return
    }
    if (end_runway && !endRunway) {
        status(res, 400, "end_runway must be a runway end from 1-36, optionally followed by L, C, or R (for example 09 or 27L)")
        return
    }
    if (startRunway && !database.getRouteRunwayEnds(startAirport.ident).some(row => row.name === startRunway)) {
        status(res, 400, `start_runway ${startRunway} is not an available runway end at ${startAirport.ident}`)
        return
    }
    if (endRunway && !database.getRouteRunwayEnds(endAirport.ident).some(row => row.name === endRunway)) {
        status(res, 400, `end_runway ${endRunway} is not an available runway end at ${endAirport.ident}`)
        return
    }

    try {
        const parsed = parseRoute(route, startAirport, endAirport, startRunway, endRunway, database)
        const out = {
            response: ok(),
            data: {
                start: { ident: startAirport.ident, runway: startRunway, coordinates: { lat: startAirport.laty, lon: startAirport.lonx } },
                end: { ident: endAirport.ident, runway: endRunway, coordinates: { lat: endAirport.laty, lon: endAirport.lonx } },
                fixes: parsed.fixes,
                procedures: [parsed.sid, parsed.star].filter(Boolean).map(standardizeProcedure)
            },
            warnings: parsed.warnings
        }
        res.status(200).json(out)
    } catch (error) {
        status(res, 400, error.message)
    }
}

module.exports = { request }
