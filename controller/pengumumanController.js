const { Op } = require("sequelize");
const db = require("../models");
const ApiError = require("../utils/ApiError");
const { ok, created } = require("../utils/response");
const { createValidator } = require("../utils/validator");
const { parsePagination, buildMeta, likeValue, cleanQuery } = require("../utils/pagination");
const { parseId, assertOwner, findTurnamen, findOwnedTurnamen } = require("../middleware/ownership");

const includePenulis = { model: db.User, as: "penulis", attributes: ["id", "nama"] };

function validasiPengumuman(input) {
  const v = createValidator(input);
  v.string("judul", { required: true, max: 100, label: "judul" });
  v.string("isi", { required: true, max: 1000, label: "isi" });
  if (!v.valid) throw new ApiError(400, "Validasi gagal", v.errors);
  return v.values;
}

async function findPengumumanOwned(id, user) {
  const p = await db.Pengumuman.findByPk(id);
  if (!p) throw new ApiError(404, "Pengumuman tidak ditemukan.");
  assertOwner(await findTurnamen(p.turnamen_id), user);
  return p;
}

// GET /api/turnamen/:id/pengumuman?q=   (REQ-PGM-2, REQ-PGM-5)
async function getAllByTurnamen(req, res) {
  const turnamenId = parseId(req.params.id);
  await findTurnamen(turnamenId);

  const q = cleanQuery(req.query.q);
  const cond = { turnamen_id: turnamenId };
  if (q) {
    const like = likeValue(q);
    cond[Op.or] = [{ judul: like }, { isi: like }];
  }

  const pg = parsePagination(req.query);
  const { rows, count } = await db.Pengumuman.findAndCountAll({
    where: cond,
    include: [includePenulis],
    order: [["dibuat_pada", "DESC"], ["id", "DESC"]],
    limit: pg.limit,
    offset: pg.offset
  });

  return ok(res, "Daftar pengumuman", rows, 200, { pagination: buildMeta(pg, count) });
}

// POST /api/turnamen/:id/pengumuman   (REQ-PGM-1) - penulis dan waktu diisi server
async function create(req, res) {
  const turnamen = await findOwnedTurnamen(parseId(req.params.id), req.user);
  const data = validasiPengumuman(req.body);

  const p = await db.Pengumuman.create({ ...data, turnamen_id: turnamen.id, penulis_id: req.user.id });
  const hasil = await db.Pengumuman.findByPk(p.id, { include: [includePenulis] });
  return created(res, "Pengumuman berhasil dibuat", hasil);
}

// PUT /api/pengumuman/:id   (REQ-PGM-3)
async function update(req, res) {
  const p = await findPengumumanOwned(parseId(req.params.id), req.user);
  const data = validasiPengumuman({ ...p.get({ plain: true }), ...(req.body || {}) });

  await p.update(data);
  const hasil = await db.Pengumuman.findByPk(p.id, { include: [includePenulis] });
  return ok(res, "Pengumuman berhasil diperbarui", hasil);
}

// DELETE /api/pengumuman/:id   (REQ-PGM-4)
async function remove(req, res) {
  const p = await findPengumumanOwned(parseId(req.params.id), req.user);
  await p.destroy();
  return ok(res, "Pengumuman berhasil dihapus");
}

module.exports = { getAllByTurnamen, create, update, remove };
