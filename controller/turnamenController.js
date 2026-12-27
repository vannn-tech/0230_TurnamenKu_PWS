const { Op } = require("sequelize");
const db = require("../models");
const ApiError = require("../utils/ApiError");
const { ok, created } = require("../utils/response");
const { createValidator } = require("../utils/validator");
const { parsePagination, buildMeta, likeValue, cleanQuery } = require("../utils/pagination");
const { parseId, findTurnamen, findOwnedTurnamen } = require("../middleware/ownership");

const STATUS = ["akan_datang", "berlangsung", "selesai"];
const includePanitia = { model: db.User, as: "panitia", attributes: ["id", "nama"] };

function validasiTurnamen(input) {
  const v = createValidator(input);
  v.string("nama", { required: true, max: 100, label: "nama" });
  v.string("cabang", { required: true, max: 50, label: "cabang" });
  v.string("lokasi", { required: true, max: 150, label: "lokasi" });
  v.date("tanggal_mulai", { required: true, label: "tanggal_mulai" });
  v.date("tanggal_selesai", { required: true, label: "tanggal_selesai" });
  v.string("deskripsi", { max: 5000, label: "deskripsi" });
  v.enum("status", STATUS, { fallback: "akan_datang", label: "status" });

  // REQ-TRN-2
  const { tanggal_mulai: m, tanggal_selesai: s } = v.values;
  if (m && s && s < m) v.fail("tanggal_selesai", "tanggal_selesai tidak boleh sebelum tanggal_mulai");

  if (!v.valid) throw new ApiError(400, "Validasi gagal", v.errors);
  return v.values;
}

// GET /api/turnamen?q=&status=&page=&limit=   (REQ-TRN-3, REQ-TRN-7)
async function getAll(req, res) {
  const q = cleanQuery(req.query.q);
  const status = cleanQuery(req.query.status);
  if (status && !STATUS.includes(status)) {
    throw new ApiError(400, `Filter status harus salah satu dari: ${STATUS.join(", ")}`);
  }

  const where = {};
  if (status) where.status = status;
  if (q) {
    const like = likeValue(q);
    where[Op.or] = [{ nama: like }, { cabang: like }, { lokasi: like }];
  }

  const pg = parsePagination(req.query);
  const { rows, count } = await db.Turnamen.findAndCountAll({
    where,
    include: [includePanitia],
    order: [["tanggal_mulai", "DESC"], ["id", "DESC"]],
    limit: pg.limit,
    offset: pg.offset,
    distinct: true
  });

  return ok(res, "Daftar turnamen", rows, 200, { pagination: buildMeta(pg, count) });
}

// GET /api/turnamen/:id   (REQ-TRN-4)
async function getById(req, res) {
  const id = parseId(req.params.id);
  const turnamen = await db.Turnamen.findByPk(id, { include: [includePanitia] });
  if (!turnamen) throw new ApiError(404, "Turnamen tidak ditemukan.");

  const [jumlah_tim, jumlah_pertandingan] = await Promise.all([
    db.Tim.count({ where: { turnamen_id: id } }),
    db.Pertandingan.count({ where: { turnamen_id: id } })
  ]);

  return ok(res, "Detail turnamen", { ...turnamen.toJSON(), jumlah_tim, jumlah_pertandingan });
}

// POST /api/turnamen   (REQ-TRN-1)
async function create(req, res) {
  const data = validasiTurnamen(req.body);
  const turnamen = await db.Turnamen.create({ ...data, panitia_id: req.user.id });
  const hasil = await db.Turnamen.findByPk(turnamen.id, { include: [includePanitia] });
  return created(res, "Turnamen berhasil dibuat", hasil);
}

// PUT /api/turnamen/:id   (REQ-TRN-5) - field yang tidak dikirim tetap memakai nilai lama
async function update(req, res) {
  const turnamen = await findOwnedTurnamen(parseId(req.params.id), req.user);
  const lama = turnamen.get({ plain: true });
  const data = validasiTurnamen({ ...lama, ...(req.body || {}) });

  await turnamen.update(data);
  const hasil = await db.Turnamen.findByPk(turnamen.id, { include: [includePanitia] });
  return ok(res, "Turnamen berhasil diperbarui", hasil);
}

// DELETE /api/turnamen/:id   (REQ-TRN-6) - tim, pemain, pertandingan, pengumuman ikut terhapus (CASCADE)
async function remove(req, res) {
  const turnamen = await findOwnedTurnamen(parseId(req.params.id), req.user);
  await turnamen.destroy();
  return ok(res, "Turnamen beserta tim, pemain, pertandingan, dan pengumumannya berhasil dihapus");
}

module.exports = { getAll, getById, create, update, remove, findTurnamen };
