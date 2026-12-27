const bcrypt = require("bcrypt");
const db = require("../models");
const ApiError = require("../utils/ApiError");
const { ok, created } = require("../utils/response");
const { createValidator } = require("../utils/validator");
const { signAccessToken, generateRefreshToken, hashToken } = require("../utils/token");

const SALT_ROUNDS = 10;
// Hash tiruan agar waktu respons login tetap mirip saat email tidak terdaftar
const DUMMY_HASH = bcrypt.hashSync("tidak-dipakai", SALT_ROUNDS);

function dataUser(u) {
  return { id: u.id, nama: u.nama, email: u.email, peran: u.peran };
}

async function terbitkanToken(user, transaction) {
  const refresh = generateRefreshToken();
  await db.RefreshToken.create(
    { user_id: user.id, token_hash: refresh.hash, kedaluwarsa_pada: refresh.expiresAt },
    { transaction }
  );
  return {
    access_token: signAccessToken(user),
    refresh_token: refresh.token,
    token_type: "Bearer",
    user: dataUser(user)
  };
}

// POST /api/auth/register  (REQ-AUTH-1 s.d. 4)
async function register(req, res) {
  const v = createValidator(req.body);
  v.string("nama", { required: true, max: 100, label: "nama" });
  v.email("email", { label: "email" });
  v.string("password", { required: true, min: 8, max: 72, label: "password" });
  v.enum("peran", ["panitia", "peserta"], { required: true, label: "peran" });

  const konfirmasi = v.raw("konfirmasi_password");
  if (konfirmasi === undefined || konfirmasi === null || konfirmasi === "") {
    v.fail("konfirmasi_password", "konfirmasi_password wajib diisi");
  } else if (v.values.password !== undefined && konfirmasi !== v.raw("password")) {
    v.fail("konfirmasi_password", "konfirmasi_password harus sama dengan password");
  }

  if (!v.valid) throw new ApiError(400, "Validasi gagal", v.errors);

  const { nama, email, password, peran } = v.values;

  // REQ-AUTH-3: peran Panitia memerlukan kode verifikasi dari server
  if (peran === "panitia") {
    const kode = process.env.PANITIA_CODE;
    if (!kode || req.body.kode_panitia !== kode) {
      throw new ApiError(403, "Kode panitia tidak valid");
    }
  }

  const sudahAda = await db.User.findOne({ where: { email }, attributes: ["id"] });
  if (sudahAda) {
    throw new ApiError(409, "Email sudah terdaftar", [{ field: "email", message: "email sudah terdaftar" }]);
  }

  const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
  let user;
  try {
    user = await db.User.create({ nama, email, password_hash, peran });
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError") {
      throw new ApiError(409, "Email sudah terdaftar", [{ field: "email", message: "email sudah terdaftar" }]);
    }
    throw err;
  }

  return created(res, "Registrasi berhasil. Silakan login.", dataUser(user));
}

// POST /api/auth/login  (REQ-AUTH-5, REQ-AUTH-6)
async function login(req, res) {
  const v = createValidator(req.body);
  v.email("email", { label: "email" });
  v.string("password", { required: true, max: 72, label: "password" });
  if (!v.valid) throw new ApiError(400, "Validasi gagal", v.errors);

  const user = await db.User.findOne({ where: { email: v.values.email } });
  const cocok = await bcrypt.compare(v.values.password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !cocok) throw new ApiError(401, "Email atau password salah");

  const data = await terbitkanToken(user);
  return ok(res, "Login berhasil", data);
}

// POST /api/auth/refresh  (REQ-AUTH-8: refresh token diputar)
async function refresh(req, res) {
  const token = req.body && req.body.refresh_token;
  if (typeof token !== "string" || !token) {
    throw new ApiError(400, "Validasi gagal", [{ field: "refresh_token", message: "refresh_token wajib diisi" }]);
  }

  const sesi = await db.RefreshToken.findOne({ where: { token_hash: hashToken(token) } });
  if (!sesi) throw new ApiError(401, "Refresh token tidak valid");
  if (sesi.dicabut_pada || sesi.kedaluwarsa_pada.getTime() <= Date.now()) {
    throw new ApiError(401, "Sesi berakhir, silakan masuk kembali");
  }

  const user = await db.User.findByPk(sesi.user_id);
  if (!user) throw new ApiError(401, "Refresh token tidak valid");

  const data = await db.sequelize.transaction(async (transaction) => {
    // Pencabutan bersifat atomik: bila dua permintaan memakai token yang sama, hanya satu yang berhasil
    const [dicabut] = await db.RefreshToken.update(
      { dicabut_pada: new Date() },
      { where: { id: sesi.id, dicabut_pada: null }, transaction }
    );
    if (dicabut === 0) throw new ApiError(401, "Sesi berakhir, silakan masuk kembali");
    return terbitkanToken(user, transaction);
  });

  return ok(res, "Token berhasil diperbarui", data);
}

// POST /api/auth/logout  (REQ-AUTH-11)
async function logout(req, res) {
  const token = req.body && req.body.refresh_token;
  if (typeof token !== "string" || !token) {
    throw new ApiError(400, "Validasi gagal", [{ field: "refresh_token", message: "refresh_token wajib diisi" }]);
  }

  await db.RefreshToken.update(
    { dicabut_pada: new Date() },
    { where: { token_hash: hashToken(token), user_id: req.user.id, dicabut_pada: null } }
  );

  return ok(res, "Berhasil keluar");
}

module.exports = { register, login, refresh, logout };
