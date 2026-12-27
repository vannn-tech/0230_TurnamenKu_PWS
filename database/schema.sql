-- =====================================================================
-- TurnamenKu - skema PostgreSQL (padanan kamus data SRS Lampiran B.2)
-- Pilihan 1 (otomatis): jalankan aplikasi, Sequelize membuat tabel yang belum ada.
-- Pilihan 2 (manual)  : jalankan berkas ini di pgAdmin / Supabase SQL Editor,
--                       lalu jalankan database/seed.sql untuk data uji.
-- Nama tipe ENUM sengaja sama dengan yang dibuat Sequelize agar keduanya kompatibel.
-- =====================================================================

CREATE TYPE enum_users_peran AS ENUM ('panitia', 'peserta');
CREATE TYPE enum_turnamen_status AS ENUM ('akan_datang', 'berlangsung', 'selesai');
CREATE TYPE enum_pertandingan_status AS ENUM ('terjadwal', 'selesai', 'ditunda');

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  nama          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(60)  NOT NULL,              -- hash bcrypt, bukan teks asli
  peran         enum_users_peran NOT NULL,
  dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id               SERIAL PRIMARY KEY,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash       CHAR(64) NOT NULL UNIQUE,        -- SHA-256 dari refresh token
  kedaluwarsa_pada TIMESTAMPTZ NOT NULL,
  dicabut_pada     TIMESTAMPTZ NULL
);

CREATE TABLE IF NOT EXISTS turnamen (
  id              SERIAL PRIMARY KEY,
  panitia_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  nama            VARCHAR(100) NOT NULL,
  cabang          VARCHAR(50)  NOT NULL,
  lokasi          VARCHAR(150) NOT NULL,
  tanggal_mulai   DATE NOT NULL,
  tanggal_selesai DATE NOT NULL,
  deskripsi       TEXT NULL,
  status          enum_turnamen_status NOT NULL DEFAULT 'akan_datang',
  CONSTRAINT turnamen_tanggal_cek CHECK (tanggal_selesai >= tanggal_mulai)
);
CREATE INDEX IF NOT EXISTS turnamen_panitia_id ON turnamen (panitia_id);
CREATE INDEX IF NOT EXISTS turnamen_nama ON turnamen (nama);
CREATE INDEX IF NOT EXISTS turnamen_cabang ON turnamen (cabang);

CREATE TABLE IF NOT EXISTS tim (
  id            SERIAL PRIMARY KEY,
  turnamen_id   INTEGER NOT NULL REFERENCES turnamen(id) ON DELETE CASCADE,
  nama          VARCHAR(60)  NOT NULL,
  singkatan     VARCHAR(5)   NOT NULL,
  asal_instansi VARCHAR(100) NOT NULL,
  nama_manajer  VARCHAR(100) NOT NULL,
  kontak        VARCHAR(20)  NULL,
  CONSTRAINT tim_singkatan_cek CHECK (CHAR_LENGTH(singkatan) BETWEEN 2 AND 5)
);
CREATE UNIQUE INDEX IF NOT EXISTS tim_turnamen_nama_unik ON tim (turnamen_id, nama);
CREATE INDEX IF NOT EXISTS tim_turnamen_id ON tim (turnamen_id);

CREATE TABLE IF NOT EXISTS pemain (
  id             SERIAL PRIMARY KEY,
  tim_id         INTEGER NOT NULL REFERENCES tim(id) ON DELETE CASCADE,
  nama           VARCHAR(80) NOT NULL,
  nomor_punggung SMALLINT NOT NULL,
  posisi         VARCHAR(50) NULL,
  aktif          BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT pemain_nomor_cek CHECK (nomor_punggung BETWEEN 0 AND 999)
);
CREATE UNIQUE INDEX IF NOT EXISTS pemain_tim_nomor_unik ON pemain (tim_id, nomor_punggung);
CREATE INDEX IF NOT EXISTS pemain_tim_id ON pemain (tim_id);

CREATE TABLE IF NOT EXISTS pertandingan (
  id          SERIAL PRIMARY KEY,
  turnamen_id INTEGER NOT NULL REFERENCES turnamen(id) ON DELETE CASCADE,
  tim_a_id    INTEGER NOT NULL REFERENCES tim(id) ON DELETE CASCADE,
  tim_b_id    INTEGER NOT NULL REFERENCES tim(id) ON DELETE CASCADE,
  jadwal      TIMESTAMPTZ NOT NULL,
  lokasi      VARCHAR(150) NULL,
  putaran     SMALLINT NOT NULL DEFAULT 1,
  skor_a      SMALLINT NULL,
  skor_b      SMALLINT NULL,
  status      enum_pertandingan_status NOT NULL DEFAULT 'terjadwal',
  CONSTRAINT pertandingan_tim_beda CHECK (tim_a_id <> tim_b_id),
  CONSTRAINT pertandingan_putaran_cek CHECK (putaran >= 1),
  CONSTRAINT pertandingan_skor_cek CHECK (
    (skor_a IS NULL OR skor_a >= 0) AND (skor_b IS NULL OR skor_b >= 0)
  )
);
CREATE INDEX IF NOT EXISTS pertandingan_turnamen_id ON pertandingan (turnamen_id);
CREATE INDEX IF NOT EXISTS pertandingan_tim_a_id ON pertandingan (tim_a_id);
CREATE INDEX IF NOT EXISTS pertandingan_tim_b_id ON pertandingan (tim_b_id);

CREATE TABLE IF NOT EXISTS pengumuman (
  id          SERIAL PRIMARY KEY,
  turnamen_id INTEGER NOT NULL REFERENCES turnamen(id) ON DELETE CASCADE,
  penulis_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  judul       VARCHAR(100)  NOT NULL,
  isi         VARCHAR(1000) NOT NULL,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS pengumuman_turnamen_id ON pengumuman (turnamen_id);
CREATE INDEX IF NOT EXISTS pengumuman_penulis_id ON pengumuman (penulis_id);
