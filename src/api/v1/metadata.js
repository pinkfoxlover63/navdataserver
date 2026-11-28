const {status, responseBuilder} = require("../../utils/response")
const database = require("../../database")
const { calculateAirac } = require("../../utils/airac")

function request(req, res) {
    const result = { ...database.requestMetadata() }
    if (result.airac_cycle == null) {
        const calculated = calculateAirac(result.last_load_timestamp)
        if (calculated) Object.assign(result, calculated)
    }
    const now = new Date()
    const currentAirac = calculateAirac(now.toISOString())
    result.current_airac_cycle = currentAirac?.airac_cycle ?? null
    const validThrough = typeof result.valid_through === "string" && /^\d{4}-\d{2}-\d{2}$/.test(result.valid_through)
        ? new Date(`${result.valid_through}T00:00:00Z`)
        : null
    const validThroughIsDate = validThrough && validThrough.toISOString().slice(0, 10) === result.valid_through
    result.airac_outdated = Boolean(validThroughIsDate && result.valid_through < now.toISOString().slice(0, 10))
    const response = responseBuilder(200, "OK")
    const output = {
        response,
        data: result
    }
    res.status(200).json(output)
}

module.exports = {
    request
}