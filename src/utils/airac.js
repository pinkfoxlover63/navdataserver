const DAY_MS = 24 * 60 * 60 * 1000
const CYCLE_MS = 28 * DAY_MS
const AIRAC_ANCHOR = Date.UTC(2020, 0, 2)

function calculateAirac(timestamp) {
    if (typeof timestamp !== "string" || !timestamp.trim()) return null

    const value = timestamp.trim()
    const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
    const timestampMs = Date.parse(hasTimezone ? value : `${value}Z`)
    if (!Number.isFinite(timestampMs)) return null

    const cycleIndex = Math.floor((timestampMs - AIRAC_ANCHOR) / CYCLE_MS)
    const effectiveMs = AIRAC_ANCHOR + cycleIndex * CYCLE_MS
    const effectiveDate = new Date(effectiveMs)
    const year = effectiveDate.getUTCFullYear()
    const firstCycleIndex = Math.ceil((Date.UTC(year, 0, 1) - AIRAC_ANCHOR) / CYCLE_MS)
    const cycleNumber = cycleIndex - firstCycleIndex + 1
    const nextEffectiveMs = effectiveMs + CYCLE_MS

    return {
        airac_cycle: `${String(year % 100).padStart(2, "0")}${String(cycleNumber).padStart(2, "0")}`,
        valid_through: new Date(nextEffectiveMs - DAY_MS).toISOString().slice(0, 10)
    }
}

module.exports = { calculateAirac }
