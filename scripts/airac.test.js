const { calculateAirac } = require("../src/utils/airac")

test("calculates the cycle and inclusive validity date from load time", () => {
  expect(calculateAirac("2026-11-22T12:16:26.685")).toEqual({
    airac_cycle: "2611",
    valid_through: "2026-11-25"
  })
})

test("assigns a new cycle on its effective date", () => {
  expect(calculateAirac("2026-11-25T23:59:59Z").airac_cycle).toBe("2611")
  expect(calculateAirac("2026-11-26T00:00:00Z")).toEqual({
    airac_cycle: "2612",
    valid_through: "2026-12-23"
  })
})

test("handles the 13th cycle at the calendar year boundary", () => {
  expect(calculateAirac("2026-12-23T23:59:59Z").airac_cycle).toBe("2612")
  expect(calculateAirac("2026-12-24T00:00:00Z")).toEqual({
    airac_cycle: "2613",
    valid_through: "2027-01-20"
  })
  expect(calculateAirac("2027-01-20T23:59:59Z").airac_cycle).toBe("2613")
  expect(calculateAirac("2027-01-21T00:00:00Z").airac_cycle).toBe("2701")
})

test("interprets timezone-less timestamps as UTC", () => {
  expect(calculateAirac("2026-10-28T23:59:59.999").airac_cycle).toBe("2610")
  expect(calculateAirac("2026-10-29T00:00:00").airac_cycle).toBe("2611")
})

test("returns null for missing or invalid timestamps", () => {
  expect(calculateAirac(null)).toBeNull()
  expect(calculateAirac("not-a-timestamp")).toBeNull()
})
