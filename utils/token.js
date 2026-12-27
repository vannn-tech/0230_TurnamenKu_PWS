const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const REFRESH_DAYS = 7;

function signAccessToken(user) {
  return jwt.sign({ id: user.id, peran: user.peran, nama: user.nama }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || "15m"
  });
}

// Refresh token berupa string acak; yang disimpan di database hanya hash SHA-256-nya
function generateRefreshToken() {
  const token = crypto.randomBytes(48).toString("hex");
  return {
    token,
    hash: hashToken(token),
    expiresAt: new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000)
  };
}

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

module.exports = { signAccessToken, generateRefreshToken, hashToken, REFRESH_DAYS };
