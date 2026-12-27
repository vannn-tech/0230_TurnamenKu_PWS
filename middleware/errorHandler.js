const { ValidationError, UniqueConstraintError, ForeignKeyConstraintError, ConnectionError } = require("sequelize");
const ApiError = require("../utils/ApiError");

function notFound(req, res, next) {
  next(new ApiError(404, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`));
}

// Satu tempat untuk semua error agar format respons selalu seragam
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500;
  let message = "Terjadi kesalahan pada server.";
  let errors;

  if (err instanceof ApiError) {
    status = err.status;
    message = err.message;
    errors = err.errors;
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Format JSON pada body tidak valid.";
  } else if (err instanceof UniqueConstraintError) {
    status = 409;
    message = "Data sudah ada (melanggar batasan unik).";
  } else if (err instanceof ForeignKeyConstraintError) {
    status = 409;
    message = "Data masih berhubungan dengan data lain atau referensinya tidak ada.";
  } else if (err instanceof ValidationError) {
    status = 400;
    message = "Validasi gagal.";
    errors = err.errors.map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof ConnectionError) {
    status = 503;
    message = "Database tidak dapat diakses.";
  }

  if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, err);

  const body = { success: false, message };
  if (errors && errors.length) body.errors = errors;
  return res.status(status).json(body);
}

module.exports = { notFound, errorHandler };
