const { spawn } = require("child_process");
const path = require("path");

const root = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 13126);

let server;
let stderr = "";
let exited = false;

async function waitForServer() {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (exited) {
      throw new Error(`server exited before becoming ready\n${stderr}`);
    }
    try {
      const response = await fetch(`http://localhost:${PORT}/api/v1/metadata`);
      if (response.ok) return;
    } catch {
      // Server is not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`server did not become ready\n${stderr}`);
}

async function httpEndpoint(endpoint) {
  const response = await fetch(`http://localhost:${PORT}/api/v1/${endpoint}`);
  return response.status;
}

beforeAll(async () => {
  server = spawn(process.execPath, ["src/index.js"], {
    cwd: root,
    env: process.env,
    stdio: ["ignore", "ignore", "pipe"],
  });

  server.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  server.on("exit", (code) => {
    exited = true;
    if (code !== 0 && code !== null) {
      stderr += `\nserver exited with code ${code}`;
    }
  });

  await waitForServer();
}, 30000);

afterAll(() => {
  if (server && !server.killed) {
    server.kill();
  }
});

test("Endpoint: CORS headers", async () => {
  const response = await fetch(`http://localhost:${PORT}/api/v1/metadata`, {
    headers: { Origin: "http://localhost:3000" },
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
});

test("Endpoint: CORS preflight", async () => {
  const response = await fetch(`http://localhost:${PORT}/api/v1/metadata`, {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:3000",
      "Access-Control-Request-Method": "GET",
    },
  });
  expect(response.status).toBe(204);
  expect(response.headers.get("access-control-allow-methods")).toContain("GET");
});

test("Endpoint: metadata", async () => {
  await expect(httpEndpoint("metadata")).resolves.toBe(200);
});

test("Endpoint: waypoints search", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/waypoints/?name=DEVID&per_page=1`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(body.response.status).toBe(200);
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.pagination.per_page).toBe(1);
});

test("Endpoint: waypoints by region and ident", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/waypoints/UL/DEVID`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(body.data.ident).toBe("DEVID");
  expect(body.data.region).toBe("UL");
});

test("Endpoint: waypoints nearby", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/waypoints/nearby?lat=40.7984&lon=-73.7962&radius=1`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.some((waypoint) => waypoint.ident === "TROGS")).toBe(true);
});

test("Endpoint: waypoints nearby pagination", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/waypoints/nearby?lat=40.6413&lon=-73.7781&radius=25&per_page=2&page=2`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.length).toBeLessThanOrEqual(2);
  expect(body.pagination.per_page).toBe(2);
  expect(body.pagination.page).toBe(2);
  expect(body.pagination.offset).toBe(2);
});

test("Endpoint: waypoints nearby invalid params", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/waypoints/nearby?lat=bad&lon=-73.7781&radius=1`
  );
  expect(response.status).toBe(400);
});

test("Endpoint: NDB nearby", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/ndb/nearby?lat=68.871254&lon=-166.076004&radius=1`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.some((ndb) => ndb.ident === "LUR")).toBe(true);
});

test("Endpoint: NDB nearby pagination", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/ndb/nearby?lat=68.871254&lon=-166.076004&radius=1000&per_page=2&page=2`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.length).toBeLessThanOrEqual(2);
  expect(body.pagination.per_page).toBe(2);
  expect(body.pagination.page).toBe(2);
  expect(body.pagination.offset).toBe(2);
});

test("Endpoint: NDB nearby invalid params", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/ndb/nearby?lat=108.2&lon=-166.076004&radius=1`
  );
  expect(response.status).toBe(400);

  const body = await response.json();
  expect(body.response.message).toContain("lat must be between -90 and 90");
});

test("Endpoint: VOR search", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/vor/?name=HONIARA&per_page=1`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data[0].ident).toBe("HN");
  expect(body.data[0].channel).toBeNull();
  expect(body.pagination.per_page).toBe(1);
});

test("Endpoint: VOR by region and ident", async () => {
  const response = await fetch(`http://localhost:${PORT}/api/v1/vor/AG/HN`);
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(body.data.ident).toBe("HN");
  expect(body.data.region).toBe("AG");
  expect(body.data.metadata.id).toBe(4897);
});

test("Endpoint: VOR nearby", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/vor/nearby?lat=-9.435135&lon=160.037262&radius=1`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.some((vor) => vor.ident === "HN")).toBe(true);
});

test("Endpoint: VOR nearby pagination", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/vor/nearby?lat=-9.435135&lon=160.037262&radius=1000&per_page=2&page=2`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.length).toBeLessThanOrEqual(2);
  expect(body.pagination.per_page).toBe(2);
  expect(body.pagination.page).toBe(2);
  expect(body.pagination.offset).toBe(2);
});

test("Endpoint: VOR nearby invalid params", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/vor/nearby?lat=-9.435135&lon=181&radius=1`
  );
  expect(response.status).toBe(400);

  const body = await response.json();
  expect(body.response.message).toContain("lon between -180 and 180");
});

test("Endpoint: airports nearby", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/airports/nearby?lat=68.868568&lon=-179.37558&radius=1`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.some((airport) => airport.ident === "UHMI")).toBe(true);
  expect(body.data[0].metadata.id).toBe(1);
});

test("Endpoint: airports nearby pagination", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/airports/nearby?lat=68.868568&lon=-179.37558&radius=1000&per_page=2&page=2`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.length).toBeLessThanOrEqual(2);
  expect(body.pagination.per_page).toBe(2);
  expect(body.pagination.page).toBe(2);
  expect(body.pagination.offset).toBe(2);
});

test("Endpoint: airports nearby invalid params", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/airports/nearby?lat=68.868568&lon=-179.37558&radius=0`
  );
  expect(response.status).toBe(400);

  const body = await response.json();
  expect(body.response.message).toContain("radius must be greater than 0");
});

test("Endpoint: airways nearby", async () => {
  const response = await fetch(
    `http://localhost:${PORT}/api/v1/airways/nearby?lat=22.246666&lon=113.613342&radius=1`
  );
  expect(response.status).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.some((airway) => airway.name === "A" && airway.fragment === 1)).toBe(true);
});

test("Endpoint: unknown route", async () => {
  await expect(httpEndpoint("does-not-exist")).resolves.toBe(404);
});
