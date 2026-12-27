const { Op } = require("sequelize");

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

// REQ-PERF-3: ukuran halaman bawaan 20, maksimum 50
function parsePagination(query) {
  let page = parseInt(query.page, 10);
  let limit = parseInt(query.limit, 10);
  if (!Number.isInteger(page) || page < 1) page = 1;
  if (!Number.isInteger(limit) || limit < 1) limit = DEFAULT_LIMIT;
  if (limit > MAX_LIMIT) limit = MAX_LIMIT;
  return { page, limit, offset: (page - 1) * limit };
}

function buildMeta({ page, limit }, total) {
  return { page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) };
}

// Karakter % dan _ pada kata kunci dianggap huruf biasa, bukan wildcard
function likeValue(q) {
  const bersih = String(q).trim().slice(0, 100).replace(/[\\%_]/g, "\\$&");
  return { [Op.iLike]: `%${bersih}%` };
}

function cleanQuery(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}

module.exports = { parsePagination, buildMeta, likeValue, cleanQuery };
