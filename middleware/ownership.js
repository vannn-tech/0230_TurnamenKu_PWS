const db = require("../models");
const ApiError = require("../utils/ApiError");

const TIDAK_BERHAK = "Anda tidak memiliki akses";

// Mengubah parameter URL menjadi bilangan bulat positif, selain itu 400
function parseId(value, label = "id") {
  const n = Number(value);
  if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(n) || n < 1) {
    throw new ApiError(400, `Parameter ${label} harus berupa bilangan bulat positif.`);
  }
  return n;
}

// Panitia hanya boleh mengubah turnamen miliknya (REQ-ROLE-3)
function assertOwner(turnamen, user) {
  if (turnamen.panitia_id !== user.id) throw new ApiError(403, TIDAK_BERHAK);
}

async function findTurnamen(id) {
  const turnamen = await db.Turnamen.findByPk(id);
  if (!turnamen) throw new ApiError(404, "Turnamen tidak ditemukan.");
  return turnamen;
}

// Memuat turnamen lalu memastikan pengguna adalah pemiliknya
async function findOwnedTurnamen(id, user) {
  const turnamen = await findTurnamen(id);
  assertOwner(turnamen, user);
  return turnamen;
}

module.exports = { parseId, assertOwner, findTurnamen, findOwnedTurnamen, TIDAK_BERHAK };
