const { UniqueConstraintError } = require("sequelize");
const ApiError = require("./ApiError");

// Menjalankan operasi database; pelanggaran UNIQUE diubah menjadi 409 dengan pesan khusus.
// Berguna saat dua permintaan yang sama masuk bersamaan sehingga lolos dari pengecekan awal.
async function onUnique(operation, message) {
  try {
    return await operation();
  } catch (err) {
    if (err instanceof UniqueConstraintError) throw new ApiError(409, message);
    throw err;
  }
}

module.exports = onUnique;
