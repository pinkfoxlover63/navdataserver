function standardizeWaypoint(row) {
    return {
        ident: row.ident,
        region: row.region,
        type: row.type,
        latitude: row.laty,
        longitude: row.lonx,
        coordinates: { lat: row.laty, lon: row.lonx }
    }
}

function resolveProcedure(database, airport, name, suffix, runway, type) {
    const matches = database.getRouteProcedures(airport.ident, name, suffix)
    if (matches.length === 0) {
        return { warning: { token: name, type, airport: airport.ident, runway: runway || null, reason: `No ${type} named ${name} exists at ${airport.ident}` } }
    }
    const applicable = matches.find(row => !row.runway_name || !runway || row.runway_name === runway)
    if (!applicable) {
        return { warning: { token: name, type, airport: airport.ident, runway, reason: `${type} ${name} is not available for runway ${runway}; available runways: ${matches.map(row => row.runway_name).filter(Boolean).join(", ") || "all runways"}` } }
    }
    return { procedure: database.getRouteProcedure(applicable.approach_id) }
}

function findAirwayPath(rows, fromIds, toIds) {
    const paths = new Map()
    const grouped = new Map()
    for (const row of rows) {
        if (!grouped.has(row.airway_fragment_no)) grouped.set(row.airway_fragment_no, [])
        grouped.get(row.airway_fragment_no).push(row)
    }

    for (const fragment of grouped.values()) {
        fragment.sort((a, b) => a.sequence_no - b.sequence_no || a.airway_id - b.airway_id)
        for (const fromId of fromIds) {
            for (const toId of toIds) {
                for (let start = 0; start < fragment.length; start++) {
                    for (let end = start; end < fragment.length; end++) {
                        const segment = fragment.slice(start, end + 1)
                        const connected = segment.every((row, index) => index === 0 || segment[index - 1].to_waypoint_id === row.from_waypoint_id)
                        if (!connected) continue
                        if (segment[0].from_waypoint_id === fromId && segment[segment.length - 1].to_waypoint_id === toId) {
                            const ids = [fromId, ...segment.map(row => row.to_waypoint_id)]
                            paths.set(ids.join(","), { ids, fragment: segment[0].airway_fragment_no })
                        }
                        if (segment[0].from_waypoint_id === toId && segment[segment.length - 1].to_waypoint_id === fromId) {
                            const ids = [fromId, ...segment.slice().reverse().map(row => row.from_waypoint_id)]
                            paths.set(ids.join(","), { ids, fragment: segment[0].airway_fragment_no })
                        }
                    }
                }
            }
        }
    }
    return [...paths.values()]
}

function parseWaypointToken(token) {
    const parts = token.split(":")
    if (parts.length === 1) return { ident: parts[0], region: null }
    if (parts.length === 2 && parts.every(Boolean)) return { region: parts[0], ident: parts[1] }
    throw new Error(`Invalid route token ${token}; use IDENT or REGION:IDENT`)
}

function parseRoute(route, startAirport, endAirport, startRunway, endRunway, database) {
    const tokens = route.trim().toUpperCase().split(/\s+/)
    const warnings = []
    let sid = null
    let star = null
    let firstToken = 0
    let lastToken = tokens.length

    if (database.getRouteProceduresByName(tokens[0], "D").length > 0) {
        const result = resolveProcedure(database, startAirport, tokens[0], "D", startRunway, "SID")
        sid = result.procedure || null
        if (result.warning) warnings.push(result.warning)
        firstToken++
    }
    if (lastToken > firstToken && database.getRouteProceduresByName(tokens[lastToken - 1], "A").length > 0) {
        const result = resolveProcedure(database, endAirport, tokens[lastToken - 1], "A", endRunway, "STAR")
        star = result.procedure || null
        if (result.warning) warnings.push(result.warning)
        lastToken--
    }

    const enrouteTokens = tokens.slice(firstToken, lastToken)
    const tokenPattern = /^[A-Z0-9]{1,12}(?::[A-Z0-9]{1,12})?$/
    if (enrouteTokens.some(token => !tokenPattern.test(token))) {
        throw new Error("Route tokens must be airway/IDENT names (1-12 letters or digits) or REGION:IDENT, separated by spaces")
    }

    const resolved = []
    for (let i = 0; i < enrouteTokens.length; i++) {
        const token = enrouteTokens[i]
        const tokenFix = parseWaypointToken(token)
        const previous = resolved[resolved.length - 1]
        const airwayRows = token.includes(":") ? [] : database.getRouteAirway(token)
        if (airwayRows.length > 0) {
            if (!previous) throw new Error(`Airway ${token} requires an entry waypoint before it`)
            if (i + 1 >= enrouteTokens.length) throw new Error(`Airway ${token} requires an exit waypoint after it`)
            const nextToken = enrouteTokens[i + 1]
            const nextFix = parseWaypointToken(nextToken)
            const nextCandidates = database.getRouteWaypoints(nextFix.ident, nextFix.region)
            if (nextCandidates.length === 0) throw new Error(`Airway ${token} exit waypoint ${nextToken} was not found`)
            const airwayWaypointIds = new Set(airwayRows.flatMap(row => [row.from_waypoint_id, row.to_waypoint_id]))
            const validEntry = previous.candidates.some(row => airwayWaypointIds.has(row.waypoint_id))
            const validExit = nextCandidates.some(row => airwayWaypointIds.has(row.waypoint_id))
            if (!validEntry) throw new Error(`Waypoint ${previous.ident} is not a valid entry to airway ${token}`)
            if (!validExit) throw new Error(`Waypoint ${nextToken} is not a valid exit from airway ${token}`)
            const paths = findAirwayPath(airwayRows, previous.candidates.map(row => row.waypoint_id), nextCandidates.map(row => row.waypoint_id))
            if (paths.length === 0) throw new Error(`Airway ${token} has no continuous path from entry ${previous.ident} to exit ${nextToken}`)
            if (paths.length > 1) throw new Error(`Airway ${token} has multiple paths between entry ${previous.ident} and exit ${nextToken}`)
            const path = paths[0]
            for (const id of path.ids.slice(1, -1)) {
                const row = database.getWaypointById(id)
                if (row) resolved.push({ kind: "waypoint", ident: row.ident, candidates: [row], fix: { ...standardizeWaypoint(row), source: "airway", airway: token, fragment: path.fragment } })
            }
            const pathEnd = database.getWaypointById(path.ids[path.ids.length - 1])
            resolved.push({ kind: "waypoint", ident: nextToken, candidates: [pathEnd], fix: { ...standardizeWaypoint(pathEnd), source: "airway", airway: token, fragment: path.fragment } })
            i++
            continue
        }

        const candidates = database.getRouteWaypoints(tokenFix.ident, tokenFix.region)
        if (candidates.length === 0 && database.getRouteAirway(token).length > 0) throw new Error(`Airway ${token} requires an entry waypoint before it and an exit waypoint after it`)
        if (candidates.length === 0) throw new Error(`Route fix or airway ${token} was not found`)
        if (candidates.length > 1) throw new Error(`Route fix ${token} is ambiguous; qualify it as REGION:IDENT`)
        resolved.push({ kind: "waypoint", ident: tokenFix.ident, candidates, fix: { ...standardizeWaypoint(candidates[0]), source: "direct" } })
    }

    const fixes = resolved.map(item => item.fix)
    if (sid) {
        const sidLegs = sid.fixes.filter(leg => leg.fix_ident).map(leg => ({ ident: leg.fix_ident, region: leg.fix_region, type: leg.type, source: "SID" }))
        fixes.unshift(...sidLegs)
    }
    if (star) {
        const lastFix = fixes[fixes.length - 1]
        const selectedTransition = star.transitions.find(transition => transition.fix_ident === lastFix?.ident) || null
        star.selectedTransition = selectedTransition
        if (selectedTransition) {
            const transitionLegs = selectedTransition.legs.filter(leg => leg.fix_ident).map(leg => ({ ident: leg.fix_ident, region: leg.fix_region, type: leg.type, source: "STAR" }))
            fixes.push(...transitionLegs)
        }
        const starLegs = star.fixes.filter(leg => leg.fix_ident).map(leg => ({ ident: leg.fix_ident, region: leg.fix_region, type: leg.type, source: "STAR" }))
        fixes.push(...starLegs)
    }
    return { tokens, fixes, sid, star, warnings }
}

module.exports = { parseRoute, standardizeWaypoint }
