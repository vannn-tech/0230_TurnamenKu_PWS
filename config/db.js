const db = require("../models");

// Dipanggil sekali saat request pertama (lihat index.js).
// sync() hanya membuat tabel yang belum ada, tidak mengubah tabel yang sudah ada.
async function connectDatabase() {
  try {
    await db.sequelize.authenticate();
    console.log("Database connected successfully");

    await db.sequelize.sync();
    console.log("Database synchronized");
  } catch (err) {
    console.error("Database connection failed:", err.message);
    throw err;
  }
}

module.exports = connectDatabase;
