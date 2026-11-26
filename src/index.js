require("dotenv").config()
const express = require("express")
const path = require("path")

const app = express()
const port = process.env.PORT
const root = path.join(__dirname, "..")
const {status} = require("./utils/response")

app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*")
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS")
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization")

    if (req.method === "OPTIONS") {
        res.sendStatus(204)
        return
    }

    next()
})

app.use(express.static(path.join(root, "public")))

app.get(/^\/api\/(?<version>v\d+)\/(?<endpoint>\w+)\/?(?<data>[a-zA-Z0-9\/]*)$/, (req, res) => {
    var endpoint;
    try {
        endpoint = require(`./api/${req.params.version}/${req.params.endpoint}.js`)
    } catch (e) {
        status(res, 404, "Endpoint not found")
        return;
    }
    endpoint.request(req, res);
})

app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`)
})