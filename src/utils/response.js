function status(res, code, message) {
    res.status(code).json({
        response: {
            status: code,
            message: message
        }
    })
}

function responseBuilder(code, message) {
    return {
        status: code,
        message: message
    }
}

function ok() {
    return responseBuilder(200, "OK")
}

module.exports = {
    status,
    responseBuilder,
    ok
}