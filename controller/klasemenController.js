const db = require("../models");
const { ok } = require("../utils/response");
const { hitungKlasemen } = require("../utils/klasemen");
const { parseId, findTurnamen } = require("../middleware/ownership");

// GET /api/turnamen/:id/klasemen
// Klasemen tidak disimpan; dihitung setiap diminta sehingga selalu sesuai data pertandingan (REQ-KLS-6)
async function getKlasemen(req, res) {
  const turnamen = await findTurnamen(parseId(req.params.id));

  const [daftarTim, selesai] = await Promise.all([
    db.Tim.findAll({ where: { turnamen_id: turnamen.id }, attributes: ["id", "nama", "singkatan"] }),
    db.Pertandingan.findAll({
      where: { turnamen_id: turnamen.id, status: "selesai" },
      attributes: ["tim_a_id", "tim_b_id", "skor_a", "skor_b", "status"]
    })
  ]);

  const data = hitungKlasemen(
    daftarTim.map((t) => t.get({ plain: true })),
    selesai.map((p) => p.get({ plain: true }))
  );

  return ok(res, "Klasemen turnamen", data);
}

module.exports = { getKlasemen };
