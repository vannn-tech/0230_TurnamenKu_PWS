const express = require("express");
const router = express.Router();

const { authenticate, requirePanitia } = require("../middleware/auth");
const auth = require("../controller/authController");
const turnamen = require("../controller/turnamenController");
const tim = require("../controller/timController");
const pemain = require("../controller/pemainController");
const pertandingan = require("../controller/pertandinganController");
const klasemen = require("../controller/klasemenController");
const pengumuman = require("../controller/pengumumanController");

// ---------- Autentikasi ----------
router.post("/auth/register", auth.register);
router.post("/auth/login", auth.login);
router.post("/auth/refresh", auth.refresh);
router.post("/auth/logout", authenticate, auth.logout);

// ---------- Turnamen ----------
router.get("/turnamen", authenticate, turnamen.getAll);
router.post("/turnamen", authenticate, requirePanitia, turnamen.create);
router.get("/turnamen/:id", authenticate, turnamen.getById);
router.put("/turnamen/:id", authenticate, requirePanitia, turnamen.update);
router.delete("/turnamen/:id", authenticate, requirePanitia, turnamen.remove);

// ---------- Tim ----------
router.get("/turnamen/:id/tim", authenticate, tim.getAllByTurnamen);
router.post("/turnamen/:id/tim", authenticate, requirePanitia, tim.create);
router.get("/tim/:id", authenticate, tim.getById);
router.put("/tim/:id", authenticate, requirePanitia, tim.update);
router.delete("/tim/:id", authenticate, requirePanitia, tim.remove);

// ---------- Pemain ----------
router.get("/tim/:id/pemain", authenticate, pemain.getAllByTim);
router.post("/tim/:id/pemain", authenticate, requirePanitia, pemain.create);
router.put("/pemain/:id", authenticate, requirePanitia, pemain.update);
router.delete("/pemain/:id", authenticate, requirePanitia, pemain.remove);

// ---------- Pertandingan ----------
router.get("/turnamen/:id/pertandingan", authenticate, pertandingan.getAllByTurnamen);
router.post("/turnamen/:id/pertandingan", authenticate, requirePanitia, pertandingan.create);
router.get("/pertandingan/:id", authenticate, pertandingan.getById);
router.put("/pertandingan/:id", authenticate, requirePanitia, pertandingan.update);
router.delete("/pertandingan/:id", authenticate, requirePanitia, pertandingan.remove);

// ---------- Klasemen ----------
router.get("/turnamen/:id/klasemen", authenticate, klasemen.getKlasemen);

// ---------- Pengumuman ----------
router.get("/turnamen/:id/pengumuman", authenticate, pengumuman.getAllByTurnamen);
router.post("/turnamen/:id/pengumuman", authenticate, requirePanitia, pengumuman.create);
router.put("/pengumuman/:id", authenticate, requirePanitia, pengumuman.update);
router.delete("/pengumuman/:id", authenticate, requirePanitia, pengumuman.remove);

module.exports = router;
