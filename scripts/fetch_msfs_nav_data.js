const proc = require("node:child_process")
const path = require("node:path")
const fs = require("node:fs")
const root = path.resolve(__dirname, "..")
const {parseArgs} = require("node:util")
require("dotenv").config()

const navDataReaderExe = process.env.NAV_DATA_READER_EXE ? path.resolve(process.env.NAV_DATA_READER_EXE) : path.join(root, 'resources', 'navdatareader', 'navdatareader.exe')
const sqliteOutput = process.env.DATA_OUTPUT ? path.resolve(process.env.DATA_OUTPUT) : path.join(root, 'data', 'navdata.sqlite')
const outputDir = path.join(root, "data")
const flightSim = process.env.FS ? process.env.FS : "MSFS"
const simPackage = process.env.MSFS_PATH ? path.resolve(process.env.MSFS_PATH) : path.resolve("C:\\Program Files (x86)\\Steam\\steamapps\\common\\MicrosoftFlightSimulator\\Package")

const {values} = parseArgs({
    options: {
        fs: {type: 'string', default: flightSim},
        o: {type: 'string', default: sqliteOutput},
        p: {type: 'string', default: simPackage}
    }
})

console.log("============= Fetching FS Nav Data =============")
const r = proc.spawnSync(navDataReaderExe, ['-f', values.fs, '-o', values.o, '-b', values.p], {stdio: 'inherit'})
if (r.status !== 0) {
  console.log(r.error)
  process.exit(r.status ?? 1)
}

// Best-effort: relocate navdatareader log files into data/ so they never fail
// the fetch and never litter the working tree. Missing logs are not an error.
const logDirs = [
  path.join(root, "resources"),
  path.join(root, "resources", "navdatareader"),
  root
]
for (const dir of logDirs) {
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.log')) continue
      try {
        fs.renameSync(path.join(dir, entry.name), path.join(outputDir, entry.name))
      } catch (_) { /* destination may already exist; ignore */ }
    }
  } catch (_) { /* directory may not exist; ignore */ }
}

console.log("============= Fetching FS Nav Data Done =============")
