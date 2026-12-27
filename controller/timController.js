const { Op, fn, col, where: sqlWhere } = require("sequelize");
const db = require("../models");
const ApiError = require("../utils/ApiError");
const onUnique = require("../utils/onUnique");
const { ok, created } = require("../utils/response");
const { createValidator } = require("../utils/validator");
const { parsePagination, buildMeta, likeValue, cleanQuery } = require("../utils/pagination");
const { parseId, assertOwner, findTurnamen, findOwnedTurnamen } = require("../middleware/ownership");

const NAMA_DUPLIKAT = "Nama tim sudah digunakan";

// Jumlah pemain per tim (REQ-PMN-7), dihitung langsung di SQL
const jumlahPemain = [
  db.sequelize.literal('(SELECT COUNT(*)::int FROM "pemain" WHERE "pemain"."tim_id" = "Tim"."id")'),
  "jumlah_pemain"
];

function validasiTim(input) {
  const v = createValidator(input);
  v.string("nama", { required: true, max: 60, label: "nama" });
  v.string("singkatan", { required: true, min: 2, max: 5, label: "singkatan" });
  v.string("asal_instansi", { required: true, max: 100, label: "asal_instansi" });
  v.string("nama_manajer", { required: true, max: 100, label: "nama_manajer" });
  v.string("kontak", { max: 20, label: "kontak" });
  if (!v.valid) throw new ApiError(400, "Validasi gagal", v.errors);
  return v.values;
}

// Nama tim unik dalam satu turnamen, tanpa membedakan huruf besar/kecil (REQ-TIM-2)
async function pastikanNamaUnik(turnamenId, nama, kecualiId) {
  const cond = [{ turnamen_id: turnamenId }, sqlWhere(fn("lower", col("nama")), nama.toLowerCase())];
  if (kecualiId) cond.push({ id: { [Op.ne]: kecualiId } });
  const ada = await db.Tim.findOne({ where: { [Op.and]: cond }, attributes: ["id"] });
  if (ada) throw new ApiError(409, NAMA_DUPLIKAT, [{ field: "nama", message: NAMA_DUPLIKAT }]);
}

async function findTimOwned(id, user) {
  const tim = await db.Tim.findByPk(id);
  if (!tim) throw new ApiError(404, "Tim tidak ditemukan.");
  assertOwner(await findTurnamen(tim.turnamen_id), user);
  return tim;
}

// GET /api/turnamen/:id/tim?q=   (REQ-TIM-3, REQ-TIM-6)
async function getAllByTurnamen(req, res) {
  const turnamenId = parseId(req.params.id);
  await findTurnamen(turnamenId);

  const q = cleanQuery(req.query.q);
  const cond = { turnamen_id: turnamenId };
  if (q) {
    const like = likeValue(q);
    cond[Op.or] = [{ nama: like }, { singkatan: like }, { asal_instansi: like }];
  }

  const pg = parsePagination(req.query);
  const { rows, count } = await db.Tim.findAndCountAll({
    where: cond,
    attributes: { include: [jumlahPemain] },
    order: [["nama", "ASC"]],
    limit: pg.limit,
    offset: pg.offset
  });

  return ok(res, "Daftar tim", rows, 200, { pagination: buildMeta(pg, count) });
}

// POST /api/turnamen/:id/tim   (REQ-TIM-1)
async function create(req, res) {
  const turnamen = await findOwnedTurnamen(parseId(req.params.id), req.user);
  const data = validasiTim(req.body);

  await pastikanNamaUnik(turnamen.id, data.nama);
  const tim = await onUnique(() => db.Tim.create({ ...data, turnamen_id: turnamen.id }), NAMA_DUPLIKAT);

  return created(res, "Tim berhasil ditambahkan", tim);
}

// GET /api/tim/:id   (REQ-TIM-3: detail beserta pemain)
async function getById(req, res) {
  const id = parseId(req.params.id);
  const tim = await db.Tim.findByPk(id, {
    include: [
      { model: db.Pemain, as: "pemain" },
      { model: db.Turnamen, as: "turnamen", attributes: ["id", "nama", "cabang", "status"] }
    ],
    order: [[{ model: db.Pemain, as: "pemain" }, "nomor_punggung", "ASC"]]
  });
  if (!tim) throw new ApiError(404, "Tim tidak ditemukan.");
  return ok(res, "Detail tim", tim);
}

// PUT /api/tim/:id   (REQ-TIM-4)
async function update(req, res) {
  const tim = await findTimOwned(parseId(req.params.id), req.user);
  const data = validasiTim({ ...tim.get({ plain: true }), ...(req.body || {}) });

  await pastikanNamaUnik(tim.turnamen_id, data.nama, tim.id);
  await onUnique(() => tim.update(data), NAMA_DUPLIKAT);

  return ok(res, "Tim berhasil diperbarui", tim);
}

// DELETE /api/tim/:id   (REQ-TIM-5)
async function remove(req, res) {
  const tim = await findTimOwned(parseId(req.params.id), req.user);

  const adaPertandingan = await db.Pertandingan.count({
    where: { [Op.or]: [{ tim_a_id: tim.id }, { tim_b_id: tim.id }] }
  });
  if (adaPertandingan > 0) {
    throw new ApiError(409, "Tim tidak dapat dihapus karena sudah memiliki pertandingan");
  }

  await tim.destroy();
  return ok(res, "Tim beserta pemainnya berhasil dihapus");
}

module.exports = { getAllByTurnamen, create, getById, update, remove, findTimOwned };
