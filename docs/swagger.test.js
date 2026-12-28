// Smoke test dokumentasi dan routing tanpa database sungguhan. Jalankan: npm test
const assert = require("node:assert/strict");
const test = require("node:test");

process.env.NODE_ENV = "development";
process.env.DB_DIALECT = "postgres";
process.env.DB_USER = "postgres";
process.env.DB_DATABASE = "test";
process.env.JWT_SECRET = "test-only-secret";

let databaseCalls = 0;
const dbPath = require.resolve("../config/db");
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: async () => { databaseCalls++; } };

const app = require("../index");
const apiRouter = require("../routes/api");

test("Swagger, OpenAPI, JWT, dan kecocokan operasi dengan router", async () => {
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve, reject) => { server.once("listening", resolve); server.once("error", reject); });
    const base = `http://127.0.0.1:${server.address().port}`;

    const docs = await fetch(base + "/api-docs");
    assert.equal(docs.status, 200);
    const html = await docs.text();
    assert.match(html, /SwaggerUIBundle/);
    assert.doesNotMatch(html, /cdn\.jsdelivr/, "Swagger UI harus dimuat dari domain sendiri");
    const bundle = await fetch(base + "/swagger/swagger-ui-bundle.js");
    assert.equal(bundle.status, 200);
    assert.equal((await fetch(base + "/swagger/swagger-ui.css")).status, 200);

    const response = await fetch(base + "/openapi.json");
    assert.equal(response.status, 200);
    const spec = await response.json();
    assert.equal(spec.openapi, "3.0.3");
    assert.equal(spec.servers[0].url, "/api");
    assert.equal(databaseCalls, 0, "dokumentasi tidak boleh membuka koneksi database");

    // Setiap route di router harus terdokumentasi, dan sebaliknya
    const actual = apiRouter.stack.filter((l) => l.route).flatMap((l) =>
      Object.keys(l.route.methods).map((m) => `${m} ${l.route.path.replace(/:(\w+)/g, "{$1}")}`));
    const documented = Object.entries(spec.paths).flatMap(([p, ops]) => Object.keys(ops).map((m) => `${m} ${p}`));
    assert.deepEqual(documented.sort(), actual.sort());
    assert.equal(documented.length, 28, "SRS Tabel 5 mendefinisikan 28 endpoint");

    // Endpoint publik tanpa security; selebihnya wajib bearerAuth
    const publik = ["/auth/register", "/auth/login", "/auth/refresh"];
    for (const [path, ops] of Object.entries(spec.paths)) {
      for (const op of Object.values(ops)) {
        assert.deepEqual(op.security, publik.includes(path) ? [] : [{ bearerAuth: [] }], path);
      }
    }

    // Semua $ref harus menunjuk komponen yang ada
    const verifyRefs = (v) => {
      if (!v || typeof v !== "object") return;
      if (v.$ref) {
        const [, , group, name] = v.$ref.split("/");
        assert.ok(spec.components[group][name], v.$ref);
      }
      for (const child of Object.values(v)) verifyRefs(child);
    };
    verifyRefs(spec);

    // Endpoint terlindungi menolak permintaan tanpa token
    const tanpaToken = await fetch(base + "/api/turnamen");
    assert.equal(tanpaToken.status, 401);
    const body = await tanpaToken.json();
    assert.equal(body.success, false);
    assert.equal(body.message, "Authorization token tidak ditemukan.");

    const tokenAsal = await fetch(base + "/api/turnamen", { headers: { Authorization: "Bearer abc.def.ghi" } });
    assert.equal(tokenAsal.status, 401);

    // Validasi login kosong
    const login = await fetch(base + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    assert.equal(login.status, 400);

    // JSON rusak -> 400 dengan format seragam
    const rusak = await fetch(base + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{rusak" });
    assert.equal(rusak.status, 400);
    assert.equal((await rusak.json()).success, false);

    // Route tidak dikenal -> 404 JSON
    const hilang = await fetch(base + "/api/tidak-ada");
    assert.equal(hilang.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
