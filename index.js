require("dotenv").config();
const express = require("express");
const connectDatabase = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Halaman awal dan dokumentasi dapat diakses tanpa login dan tanpa koneksi database.
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "TurnamenKu API berjalan",
    data: { dokumentasi: "/api-docs", openapi: "/openapi.json", basePath: "/api" }
  });
});
app.use(require("./docs/swagger"));

// Koneksi database dibuat sekali, pada request pertama yang membutuhkannya (cocok untuk serverless Vercel).
let databaseReady = false;
let databasePromise = null;

app.use("/api", async (req, res, next) => {
  try {
    if (!databaseReady) {
      if (!databasePromise) databasePromise = connectDatabase();
      await databasePromise;
      databaseReady = true;
    }
    next();
  } catch (error) {
    console.error("Database initialization failed:", error.message);
    databasePromise = null; // coba lagi pada request berikutnya
    return res.status(503).json({ success: false, message: "Database tidak dapat diakses." });
  }
});

app.use("/api", require("./routes/api"));

app.use(notFound);
app.use(errorHandler);

// Jalankan server ketika index.js dieksekusi langsung di komputer lokal.
// Vercel cukup mengimpor app tanpa membuka port.
if (require.main === module && !process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    console.log(`Swagger UI: http://localhost:${port}/api-docs`);
  });
}

module.exports = app;
