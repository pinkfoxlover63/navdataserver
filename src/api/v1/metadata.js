const {status, responseBuilder} = require("../../utils/response")
const database = require("../../database")

function request(req, res) {
    var result = database.requestMetadata()
    var response = responseBuilder(200, "OK")
    var output = {
        response,
        data: result
    }
    res.status(200).json(output)
}

module.exports = {
    request
}