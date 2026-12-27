const { Op, cast, col, where: sqlWhere } = require("sequelize");
const db = require("../models");
const ApiError = require("../utils/ApiError");
const onUnique = require("../utils/onUnique");
const { ok, created } = require("../utils/response");
const { createValidator } = require("../utils/validator");
const { parsePagination, buildMeta, likeValue, cleanQuery } = require("../utils/pagination");
const { parseId } = require("../middleware/ownership");
const { findTimOwned } = require("./timController");

const NOMOR_DUPLIKAT = "Nomor punggung sudah digunakan pada tim ini";

function validasiPemain(input) {
  const v = createValidator(input);
  v.string("nama", { required: true, max: 80, label: "nama" });
  v.int("nomor_punggung", { required: true, min: 0, max: 999, label: "nomor_punggung" });
  v.string("posisi", { max: 50, label: "posisi" });
  v.bool("aktif", { fallback: true, label: "aktif" });
  if (!v.valid) throw new ApiError(400, "Validasi gagal", v.errors);
  return v.values;
}

async function pastikanNomorUnik(timId, nomor, kecualiId) {
  const cond = { tim_id: timId, nomor_punggung: nomor };
  if (kecualiId) cond.id = { [Op.ne]: kecualiId };
  const ada = await db.Pemain.findOne({ where: cond, attributes: ["id"] });
  if (ada) throw new ApiError(409, NOMOR_DUPLIKAT, [{ field: "nomor_punggung", message: NOMOR_DUPLIKAT }]);
}

async function findPemainOwned(id, user) {
  const pemain = await db.Pemain.findByPk(id);
  if (!pemain) throw new ApiError(404, "Pemain tidak ditemukan.");
  await findTimOwned(pemain.tim_id, user); // memeriksa kepemilikan lewat tim -> turnamen
  return pemain;
}

// GET /api/tim/:id/pemain?q=   (REQ-PMN-3, REQ-PMN-6)
async function getAllByTim(req, res) {
  const timId = parseId(req.params.id);
  if (!(await db.Tim.findByPk(timId, { attributes: ["id"] }))) throw new ApiError(404, "Tim tidak ditemukan.");

  const q = cleanQuery(req.query.q);
  const cond = { [Op.and]: [{ tim_id: timId }] };
  if (q) {
    const like = likeValue(q);
    cond[Op.and].push({
      [Op.or]: [{ nama: like }, { posisi: like }, sqlWhere(cast(col("nomor_punggung"), "text"), like)]
    });
  }

  const pg = parsePagination(req.query);
  const { rows, count } = await db.Pemain.findAndCountAll({
    where: cond,
    order: [["nomor_punggung", "ASC"]],
    limit: pg.limit,
    offset: pg.offset
  });

  return ok(res, "Daftar pemain", rows, 200, { pagination: buildMeta(pg, count) });
}

// POST /api/tim/:id/pemain   (REQ-PMN-1, REQ-PMN-2)
async function create(req, res) {
  const tim = await findTimOwned(parseId(req.params.id), req.user);
  const data = validasiPemain(req.body);

  await pastikanNomorUnik(tim.id, data.nomor_punggung);
  const pemain = await onUnique(() => db.Pemain.create({ ...data, tim_id: tim.id }), NOMOR_DUPLIKAT);

  return created(res, "Pemain berhasil ditambahkan", pemain);
}

// PUT /api/pemain/:id   (REQ-PMN-4)
async function update(req, res) {
  const pemain = await findPemainOwned(parseId(req.params.id), req.user);
  const data = validasiPemain({ ...pemain.get({ plain: true }), ...(req.body || {}) });

  await pastikanNomorUnik(pemain.tim_id, data.nomor_punggung, pemain.id);
  await onUnique(() => pemain.update(data), NOMOR_DUPLIKAT);

  return ok(res, "Pemain berhasil diperbarui", pemain);
}

// DELETE /api/pemain/:id   (REQ-PMN-5)
async function remove(req, res) {
  const pemain = await findPemainOwned(parseId(req.params.id), req.user);
  await pemain.destroy();
  return ok(res, "Pemain berhasil dihapus");
}

module.exports = { getAllByTim, create, update, remove };
