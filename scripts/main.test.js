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

test("Endpoint: unknown route", async () => {
  await expect(httpEndpoint("does-not-exist")).resolves.toBe(404);
});
