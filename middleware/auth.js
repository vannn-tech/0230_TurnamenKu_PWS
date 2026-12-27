const jwt = require("jsonwebtoken");
const ApiError = require("../utils/ApiError");

// Memeriksa header "Authorization: Bearer <access_token>" (REQ-AUTH-7)
function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header) throw new ApiError(401, "Authorization token tidak ditemukan.");

  const [skema, token] = header.split(" ");
  if (skema !== "Bearer" || !token) throw new ApiError(401, "Format token tidak valid. Gunakan: Bearer <token>.");

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id, peran: payload.peran, nama: payload.nama };
    next();
  } catch (err) {
    // Aplikasi memakai pesan ini sebagai tanda untuk memanggil /api/auth/refresh (REQ-AUTH-8)
    if (err.name === "TokenExpiredError") throw new ApiError(401, "Token kedaluwarsa.");
    throw new ApiError(401, "Token tidak valid.");
  }
}

// Hanya peran Panitia yang boleh membuat, mengubah, dan menghapus data (REQ-ROLE-2)
function requirePanitia(req, res, next) {
  if (!req.user || req.user.peran !== "panitia") {
    throw new ApiError(403, "Anda tidak memiliki akses");
  }
  next();
}

module.exports = { authenticate, requirePanitia };
