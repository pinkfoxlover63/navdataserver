jest.mock("../src/database", () => ({
  requestMetadata: jest.fn()
}))

const database = require("../src/database")
const metadata = require("../src/api/v1/metadata")

describe("metadata AIRAC fallback", () => {
  function request() {
    const response = {
      status: jest.fn(() => response),
      json: jest.fn()
    }
    metadata.request({}, response)
    return response.json.mock.calls[0][0]
  }

  afterEach(() => {
    jest.useRealTimers()
  })

  test("calculates the current cycle and flags expired loaded data", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-11-26T12:00:00Z"))
    database.requestMetadata.mockReturnValue({
      last_load_timestamp: "2026-11-22T12:16:26.685",
      airac_cycle: null,
      valid_through: null
    })

    const output = request()
    expect(output.response.status).toBe(200)
    expect(output.data).toEqual({
      last_load_timestamp: "2026-11-22T12:16:26.685",
      airac_cycle: "2611",
      valid_through: "2026-11-25",
      current_airac_cycle: "2612",
      airac_outdated: true
    })
  })

  test("does not flag current or future validity dates", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-11-25T23:59:59Z"))
    database.requestMetadata.mockReturnValue({
      last_load_timestamp: "2026-11-22T12:16:26.685",
      airac_cycle: "2611",
      valid_through: "2026-11-25"
    })

    expect(request().data.airac_outdated).toBe(false)
    expect(request().data.current_airac_cycle).toBe("2611")

    database.requestMetadata.mockReturnValue({
      airac_cycle: "2612",
      valid_through: "2026-12-23"
    })
    expect(request().data.airac_outdated).toBe(false)
  })

  test("does not flag when validity date is missing or invalid", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-11-26T12:00:00Z"))
    database.requestMetadata.mockReturnValue({ airac_cycle: "2611", valid_through: null })
    expect(request().data.airac_outdated).toBe(false)
    database.requestMetadata.mockReturnValue({ airac_cycle: "2611", valid_through: "not-a-date" })
    expect(request().data.airac_outdated).toBe(false)
  })

  test("preserves stored cycle and validity date", () => {
    const stored = {
      last_load_timestamp: "2026-11-22T12:16:26.685",
      airac_cycle: "2609",
      valid_through: "2026-09-30"
    }
    database.requestMetadata.mockReturnValue(stored)

    const output = request()
    expect(output.data).toMatchObject(stored)
    expect(output.data.airac_outdated).toBe(true)
    expect(stored.airac_cycle).toBe("2609")
  })

  test("leaves null fields unchanged when timestamp is invalid", () => {
    database.requestMetadata.mockReturnValue({
      last_load_timestamp: "invalid",
      airac_cycle: null,
      valid_through: null
    })

    expect(request().data).toMatchObject({
      last_load_timestamp: "invalid",
      airac_cycle: null,
      valid_through: null,
      current_airac_cycle: "2612",
      airac_outdated: false
    })
  })
})
