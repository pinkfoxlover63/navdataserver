const {status, ok} = require("../../utils/response")
const database = require("../../database")
const { pagination, getFrequencies, getAirport } = database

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
        let rows = getFrequencies(airport.ident)
        let srows = []
        rows.forEach(e => srows.push(standardization(e)))
        let responseData = {
            airport_ident: airport.ident,
            frequencies: srows
        }
        out.data = responseData
        out.response = ok()
        res.status(200).json(out)
    } else {
        status(res, 400, "Plese specify an airport ident")
    }
}

function standardization(row) {
    let data = {
        type: row.type,
        frequency: row.frequency,
        name: row.name
    }
    return data;
}

module.exports = {
    request
}