const { Op } = require("sequelize");
const db = require("../models");
const ApiError = require("../utils/ApiError");
const { ok, created } = require("../utils/response");
const { createValidator } = require("../utils/validator");
const { parsePagination, buildMeta, likeValue, cleanQuery } = require("../utils/pagination");
const { parseId, assertOwner, findTurnamen, findOwnedTurnamen } = require("../middleware/ownership");

const STATUS = ["terjadwal", "selesai", "ditunda"];

const includeTim = [
  { model: db.Tim, as: "tim_a", attributes: ["id", "nama", "singkatan"] },
  { model: db.Tim, as: "tim_b", attributes: ["id", "nama", "singkatan"] }
];

async function validasiPertandingan(input, turnamenId) {
  const v = createValidator(input);
  v.int("tim_a_id", { required: true, min: 1, label: "tim_a_id" });
  v.int("tim_b_id", { required: true, min: 1, label: "tim_b_id" });
  v.datetime("jadwal", { required: true, label: "jadwal" });
  v.string("lokasi", { max: 150, label: "lokasi" });
  v.int("putaran", { min: 1, max: 255, fallback: 1, label: "putaran" });
  v.enum("status", STATUS, { fallback: "terjadwal", label: "status" });
  v.int("skor_a", { min: 0, max: 999, label: "skor_a" });
  v.int("skor_b", { min: 0, max: 999, label: "skor_b" });

  const { tim_a_id, tim_b_id, status, skor_a, skor_b } = v.values;

  // REQ-PTD-2: tim A dan tim B berbeda dan keduanya dari turnamen yang sama
  if (tim_a_id && tim_b_id) {
    if (tim_a_id === tim_b_id) {
      v.fail("tim_b_id", "tim_a_id dan tim_b_id tidak boleh sama");
    } else {
      const ditemukan = await db.Tim.findAll({
        where: { id: [tim_a_id, tim_b_id], turnamen_id: turnamenId },
        attributes: ["id"]
      });
      const ids = ditemukan.map((t) => t.id);
      if (!ids.includes(tim_a_id)) v.fail("tim_a_id", "Tim A tidak ditemukan pada turnamen ini");
      if (!ids.includes(tim_b_id)) v.fail("tim_b_id", "Tim B tidak ditemukan pada turnamen ini");
    }
  }

  // REQ-PTD-3: skor wajib dan lengkap bila selesai, harus kosong bila belum selesai
  if (status === "selesai") {
    if (skor_a === null || skor_a === undefined) v.fail("skor_a", "skor_a wajib diisi bila status selesai");
    if (skor_b === null || skor_b === undefined) v.fail("skor_b", "skor_b wajib diisi bila status selesai");
  } else if (status) {
    if (skor_a !== null && skor_a !== undefined) v.fail("skor_a", "skor_a harus kosong bila status bukan selesai");
    if (skor_b !== null && skor_b !== undefined) v.fail("skor_b", "skor_b harus kosong bila status bukan selesai");
  }

  if (!v.valid) throw new ApiError(400, "Validasi gagal", v.errors);
  return v.values;
}

async function findPertandinganOwned(id, user) {
  const p = await db.Pertandingan.findByPk(id);
  if (!p) throw new ApiError(404, "Pertandingan tidak ditemukan.");
  assertOwner(await findTurnamen(p.turnamen_id), user);
  return p;
}

// GET /api/turnamen/:id/pertandingan?q=&status=   (REQ-PTD-4, REQ-PTD-7)
async function getAllByTurnamen(req, res) {
  const turnamenId = parseId(req.params.id);
  await findTurnamen(turnamenId);

  const q = cleanQuery(req.query.q);
  const status = cleanQuery(req.query.status);
  if (status && !STATUS.includes(status)) {
    throw new ApiError(400, `Filter status harus salah satu dari: ${STATUS.join(", ")}`);
  }

  const cond = { turnamen_id: turnamenId };
  if (status) cond.status = status;
  if (q) {
    const like = likeValue(q);
    cond[Op.or] = [{ "$tim_a.nama$": like }, { "$tim_b.nama$": like }];
  }

  const pg = parsePagination(req.query);
  const { rows, count } = await db.Pertandingan.findAndCountAll({
    where: cond,
    include: includeTim,
    order: [["jadwal", "ASC"], ["id", "ASC"]],
    limit: pg.limit,
    offset: pg.offset,
    subQuery: false,
    distinct: true
  });

  return ok(res, "Daftar pertandingan", rows, 200, { pagination: buildMeta(pg, count) });
}

// POST /api/turnamen/:id/pertandingan   (REQ-PTD-1)
async function create(req, res) {
  const turnamen = await findOwnedTurnamen(parseId(req.params.id), req.user);
  const data = await validasiPertandingan(req.body, turnamen.id);

  const p = await db.Pertandingan.create({ ...data, turnamen_id: turnamen.id });
  const hasil = await db.Pertandingan.findByPk(p.id, { include: includeTim });
  return created(res, "Pertandingan berhasil dijadwalkan", hasil);
}

// GET /api/pertandingan/:id   (REQ-PTD-4)
async function getById(req, res) {
  const p = await db.Pertandingan.findByPk(parseId(req.params.id), {
    include: [...includeTim, { model: db.Turnamen, as: "turnamen", attributes: ["id", "nama", "cabang", "status"] }]
  });
  if (!p) throw new ApiError(404, "Pertandingan tidak ditemukan.");
  return ok(res, "Detail pertandingan", p);
}

// PUT /api/pertandingan/:id   (REQ-PTD-5: ubah jadwal, lokasi, status, dan koreksi skor kapan saja)
async function update(req, res) {
  const p = await findPertandinganOwned(parseId(req.params.id), req.user);
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const gabungan = { ...p.get({ plain: true }), ...body };

  // Bila status diubah menjadi bukan "selesai" dan skor tidak dikirim, skor lama dikosongkan
  if (gabungan.status !== "selesai") {
    if (!("skor_a" in body)) gabungan.skor_a = null;
    if (!("skor_b" in body)) gabungan.skor_b = null;
  }

  const data = await validasiPertandingan(gabungan, p.turnamen_id);
  await p.update(data);

  const hasil = await db.Pertandingan.findByPk(p.id, { include: includeTim });
  return ok(res, "Pertandingan berhasil diperbarui", hasil);
}

// DELETE /api/pertandingan/:id   (REQ-PTD-6) - klasemen otomatis dihitung ulang karena tidak disimpan
async function remove(req, res) {
  const p = await findPertandinganOwned(parseId(req.params.id), req.user);
  await p.destroy();
  return ok(res, "Pertandingan berhasil dihapus");
}

module.exports = { getAllByTurnamen, create, getById, update, remove };
