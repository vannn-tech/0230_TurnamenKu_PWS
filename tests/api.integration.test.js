// Uji alur lengkap ke PostgreSQL sungguhan. Dilewati kecuali RUN_INTEGRATION=1.
//   Windows (PowerShell): $env:RUN_INTEGRATION=1; npm test
//   Linux/macOS         : RUN_INTEGRATION=1 npm test
// Membutuhkan .env lokal (DB_*, JWT_SECRET, PANITIA_CODE). Data uji dibersihkan di akhir.
const assert = require("node:assert/strict");
const test = require("node:test");

process.env.NODE_ENV = "development";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-only-secret";
process.env.PANITIA_CODE = process.env.PANITIA_CODE || "KODE-UJI";

const skip = !process.env.RUN_INTEGRATION;

test("alur lengkap API TurnamenKu", { skip, timeout: 120000 }, async () => {
  const app = require("../index");
  const db = require("../models");
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const stamp = Date.now();
  const PASS = "Password123";
  const createdUsers = [];

  const call = async (method, path, { token, body, raw } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body || raw ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: raw !== undefined ? raw : body ? JSON.stringify(body) : undefined
    });
    const json = await res.json();
    return { status: res.status, body: json };
  };
  const expectStatus = (r, status, msg) => assert.equal(r.status, status, `${msg || ""} -> ${r.status} ${JSON.stringify(r.body)}`);

  try {
    // ---------- Register & Login ----------
    let r = await call("POST", "/auth/register", { body: {} });
    expectStatus(r, 400, "register kosong");
    assert.ok(r.body.errors.some((e) => e.field === "email"));

    r = await call("POST", "/auth/register", { body: { nama: "A", email: `x${stamp}@t.id`, password: "12345", konfirmasi_password: "12345", peran: "peserta" } });
    expectStatus(r, 400, "password pendek");

    r = await call("POST", "/auth/register", { body: { nama: "A", email: `x${stamp}@t.id`, password: PASS, konfirmasi_password: "beda", peran: "peserta" } });
    expectStatus(r, 400, "konfirmasi beda");

    r = await call("POST", "/auth/register", { body: { nama: "Panitia Salah", email: `salah${stamp}@t.id`, password: PASS, konfirmasi_password: PASS, peran: "panitia", kode_panitia: "SALAH" } });
    expectStatus(r, 403, "kode panitia salah");
    assert.equal(r.body.message, "Kode panitia tidak valid");
    assert.equal(await db.User.count({ where: { email: `salah${stamp}@t.id` } }), 0, "akun tidak boleh dibuat");

    const daftar = async (nama, peran) => {
      const email = `${peran}${nama}${stamp}@t.id`;
      const res = await call("POST", "/auth/register", {
        body: { nama, email, password: PASS, konfirmasi_password: PASS, peran, ...(peran === "panitia" ? { kode_panitia: process.env.PANITIA_CODE } : {}) }
      });
      expectStatus(res, 201, `register ${nama}`);
      assert.equal(res.body.data.password_hash, undefined);
      assert.equal(res.body.data.password, undefined);
      createdUsers.push(email.toLowerCase()); // email disimpan huruf kecil oleh server
      return email;
    };
    const emailA = await daftar("PanitiaA", "panitia");
    const emailB = await daftar("PanitiaB", "panitia");
    const emailP = await daftar("PesertaP", "peserta");

    r = await call("POST", "/auth/register", { body: { nama: "Dup", email: emailA.toUpperCase(), password: PASS, konfirmasi_password: PASS, peran: "peserta" } });
    expectStatus(r, 409, "email duplikat (beda huruf besar)");

    r = await call("POST", "/auth/login", { body: { email: emailA, password: "salah-salah" } });
    expectStatus(r, 401, "password salah");
    const pesanSalahPass = r.body.message;
    r = await call("POST", "/auth/login", { body: { email: `tidakada${stamp}@t.id`, password: PASS } });
    expectStatus(r, 401, "email tak terdaftar");
    assert.equal(r.body.message, pesanSalahPass, "pesan harus sama agar tidak membocorkan email mana yang terdaftar");
    assert.equal(pesanSalahPass, "Email atau password salah");

    const login = async (email) => {
      const res = await call("POST", "/auth/login", { body: { email, password: PASS } });
      expectStatus(res, 200, "login");
      assert.ok(res.body.data.access_token && res.body.data.refresh_token);
      assert.equal(res.body.data.user.email, email.toLowerCase());
      return res.body.data;
    };
    const A = await login(emailA);
    const B = await login(emailB);
    const P = await login(emailP);

    // ---------- Token ----------
    expectStatus(await call("GET", "/turnamen"), 401, "tanpa token");
    expectStatus(await call("GET", "/turnamen", { token: "ngawur" }), 401, "token ngawur");
    const jwt = require("jsonwebtoken");
    const kedaluwarsa = jwt.sign({ id: 1, peran: "panitia" }, process.env.JWT_SECRET, { expiresIn: -10 });
    r = await call("GET", "/turnamen", { token: kedaluwarsa });
    expectStatus(r, 401, "token kedaluwarsa");
    assert.equal(r.body.message, "Token kedaluwarsa.");

    // ---------- Turnamen ----------
    r = await call("POST", "/turnamen", { token: P.access_token, body: { nama: "x" } });
    expectStatus(r, 403, "peserta membuat turnamen");
    assert.equal(r.body.message, "Anda tidak memiliki akses");

    r = await call("POST", "/turnamen", { token: A.access_token, body: { nama: "Liga", cabang: "Futsal", lokasi: "GOR", tanggal_mulai: "2026-12-20", tanggal_selesai: "2026-12-10" } });
    expectStatus(r, 400, "tanggal selesai sebelum mulai");
    r = await call("POST", "/turnamen", { token: A.access_token, body: {} });
    expectStatus(r, 400, "turnamen kosong");

    const nama = `Liga Uji ${stamp}`;
    r = await call("POST", "/turnamen", { token: A.access_token, body: { nama, cabang: "Futsal", lokasi: "GOR UMY", tanggal_mulai: "2026-12-10", tanggal_selesai: "2026-12-20" } });
    expectStatus(r, 201, "buat turnamen");
    const T = r.body.data;
    assert.equal(T.status, "akan_datang");
    assert.equal(T.panitia_id, r.body.data.panitia.id);

    r = await call("GET", `/turnamen?q=${encodeURIComponent(`Uji ${stamp}`)}`, { token: P.access_token });
    expectStatus(r, 200, "cari turnamen oleh peserta");
    assert.equal(r.body.data.length, 1);
    assert.equal(r.body.pagination.total, 1);
    r = await call("GET", `/turnamen?q=${stamp}&status=selesai`, { token: P.access_token });
    assert.equal(r.body.data.length, 0, "filter status");
    expectStatus(await call("GET", "/turnamen?status=ngawur", { token: P.access_token }), 400, "status filter salah");
    r = await call("GET", "/turnamen?limit=999", { token: P.access_token });
    assert.equal(r.body.pagination.limit, 50, "limit maksimum 50");
    r = await call("GET", "/turnamen?q=%25", { token: P.access_token });
    assert.equal(r.body.data.length, 0, "% diperlakukan sebagai huruf biasa");

    expectStatus(await call("GET", "/turnamen/abc", { token: P.access_token }), 400, "id bukan angka");
    expectStatus(await call("GET", "/turnamen/99999999", { token: P.access_token }), 404, "turnamen tak ada");

    r = await call("PUT", `/turnamen/${T.id}`, { token: B.access_token, body: { nama: "diretas" } });
    expectStatus(r, 403, "panitia lain mengubah");
    expectStatus(await call("DELETE", `/turnamen/${T.id}`, { token: B.access_token }), 403, "panitia lain menghapus");
    expectStatus(await call("PUT", `/turnamen/${T.id}`, { token: P.access_token, body: { nama: "x" } }), 403, "peserta mengubah");

    r = await call("PUT", `/turnamen/${T.id}`, { token: A.access_token, body: { status: "berlangsung", deskripsi: "Liga uji" } });
    expectStatus(r, 200, "pemilik mengubah (parsial)");
    assert.equal(r.body.data.status, "berlangsung");
    assert.equal(r.body.data.nama, nama, "field yang tak dikirim tidak berubah");

    // ---------- Tim ----------
    const buatTim = (token, tid, body) => call("POST", `/turnamen/${tid}/tim`, { token, body });
    const dataTim = (n, s) => ({ nama: n, singkatan: s, asal_instansi: "UMY", nama_manajer: "Manajer " + s });
    r = await buatTim(A.access_token, T.id, { ...dataTim("FT United", "FTU"), singkatan: "F" });
    expectStatus(r, 400, "singkatan 1 huruf");
    r = await buatTim(A.access_token, T.id, { ...dataTim("FT United", "FTUNIT") });
    expectStatus(r, 400, "singkatan 6 huruf");

    const tim = {};
    for (const [n, s] of [["FT United", "FTU"], ["FK Garuda", "FKG"], ["Informatika FC", "IFC"], ["Hukum Bersatu", "HKB"]]) {
      r = await buatTim(A.access_token, T.id, dataTim(n, s));
      expectStatus(r, 201, "buat tim " + n);
      tim[s] = r.body.data;
    }
    r = await buatTim(A.access_token, T.id, dataTim("ft united", "XXX"));
    expectStatus(r, 409, "nama tim duplikat (beda huruf)");
    assert.equal(r.body.message, "Nama tim sudah digunakan");
    expectStatus(await buatTim(B.access_token, T.id, dataTim("Tim B", "TMB")), 403, "bukan pemilik menambah tim");
    expectStatus(await buatTim(P.access_token, T.id, dataTim("Tim P", "TMP")), 403, "peserta menambah tim");
    expectStatus(await buatTim(A.access_token, 99999999, dataTim("Tim Z", "TMZ")), 404, "turnamen tak ada");

    // Tim di turnamen lain boleh punya nama sama
    r = await call("POST", "/turnamen", { token: B.access_token, body: { nama: `Liga B ${stamp}`, cabang: "Voli", lokasi: "GOR", tanggal_mulai: "2026-12-01", tanggal_selesai: "2026-12-02" } });
    const TB = r.body.data;
    r = await buatTim(B.access_token, TB.id, dataTim("FT United", "FTU"));
    expectStatus(r, 201, "nama sama di turnamen lain boleh");
    const timLain = r.body.data;

    r = await call("GET", `/turnamen/${T.id}/tim?q=garuda`, { token: P.access_token });
    assert.equal(r.body.data.length, 1);
    assert.equal(r.body.data[0].jumlah_pemain, 0);
    r = await call("GET", `/turnamen/${T.id}/tim?q=IFC`, { token: P.access_token });
    assert.equal(r.body.data[0].nama, "Informatika FC", "cari lewat singkatan");

    r = await call("PUT", `/tim/${tim.FKG.id}`, { token: A.access_token, body: { nama: "FT United" } });
    expectStatus(r, 409, "ubah nama jadi duplikat");
    r = await call("PUT", `/tim/${tim.FKG.id}`, { token: A.access_token, body: { nama: "FK Garuda", kontak: "0812" } });
    expectStatus(r, 200, "ubah tim tanpa mengganti nama");
    expectStatus(await call("PUT", `/tim/${tim.FKG.id}`, { token: B.access_token, body: { kontak: "1" } }), 403, "bukan pemilik mengubah tim");

    // ---------- Pemain ----------
    const buatPemain = (token, tid, body) => call("POST", `/tim/${tid}/pemain`, { token, body });
    r = await buatPemain(A.access_token, tim.FTU.id, { nama: "Andi", nomor_punggung: 10, posisi: "Pivot" });
    expectStatus(r, 201, "buat pemain");
    const pemain1 = r.body.data;
    assert.equal(pemain1.aktif, true);
    expectStatus(await buatPemain(A.access_token, tim.FTU.id, { nama: "Budi", nomor_punggung: 1, posisi: "Kiper" }), 201);
    expectStatus(await buatPemain(A.access_token, tim.FTU.id, { nama: "Dup", nomor_punggung: 10 }), 409, "nomor duplikat");
    expectStatus(await buatPemain(A.access_token, tim.FTU.id, { nama: "Besar", nomor_punggung: 1000 }), 400, "nomor > 999");
    expectStatus(await buatPemain(A.access_token, tim.FTU.id, { nama: "Neg", nomor_punggung: -1 }), 400, "nomor negatif");
    expectStatus(await buatPemain(A.access_token, tim.FTU.id, { nomor_punggung: 3 }), 400, "nama kosong");
    expectStatus(await buatPemain(P.access_token, tim.FTU.id, { nama: "P", nomor_punggung: 3 }), 403, "peserta menambah pemain");
    expectStatus(await buatPemain(B.access_token, tim.FTU.id, { nama: "P", nomor_punggung: 3 }), 403, "bukan pemilik menambah pemain");
    expectStatus(await buatPemain(A.access_token, tim.FKG.id, { nama: "Nomor sama tim lain", nomor_punggung: 10 }), 201, "nomor sama di tim lain boleh");

    r = await call("GET", `/tim/${tim.FTU.id}/pemain`, { token: P.access_token });
    assert.deepEqual(r.body.data.map((p) => p.nomor_punggung), [1, 10], "urut nomor punggung");
    r = await call("GET", `/tim/${tim.FTU.id}/pemain?q=kiper`, { token: P.access_token });
    assert.equal(r.body.data.length, 1);
    r = await call("GET", `/tim/${tim.FTU.id}/pemain?q=10`, { token: P.access_token });
    assert.equal(r.body.data[0].nama, "Andi", "cari lewat nomor punggung");
    r = await call("GET", `/turnamen/${T.id}/tim?q=United`, { token: P.access_token });
    assert.equal(r.body.data[0].jumlah_pemain, 2, "jumlah pemain pada daftar tim");

    r = await call("PUT", `/pemain/${pemain1.id}`, { token: A.access_token, body: { aktif: false } });
    expectStatus(r, 200, "ubah status aktif");
    assert.equal(r.body.data.aktif, false);
    assert.equal(r.body.data.nama, "Andi");
    r = await call("GET", `/tim/${tim.FTU.id}`, { token: P.access_token });
    expectStatus(r, 200, "detail tim");
    assert.equal(r.body.data.pemain.length, 2);
    assert.equal(r.body.data.pemain[0].nomor_punggung, 1);

    // ---------- Pertandingan ----------
    const buatPtd = (token, tid, body) => call("POST", `/turnamen/${tid}/pertandingan`, { token, body });
    const j = (hari) => `2026-12-${hari}T15:00:00+07:00`;
    r = await buatPtd(A.access_token, T.id, { tim_a_id: tim.FTU.id, tim_b_id: tim.FTU.id, jadwal: j(10) });
    expectStatus(r, 400, "tim A = tim B");
    r = await buatPtd(A.access_token, T.id, { tim_a_id: tim.FTU.id, tim_b_id: timLain.id, jadwal: j(10) });
    expectStatus(r, 400, "tim dari turnamen lain");
    r = await buatPtd(A.access_token, T.id, { tim_a_id: tim.FTU.id, tim_b_id: tim.FKG.id });
    expectStatus(r, 400, "jadwal kosong");
    r = await buatPtd(A.access_token, T.id, { tim_a_id: tim.FTU.id, tim_b_id: tim.FKG.id, jadwal: "bukan-tanggal" });
    expectStatus(r, 400, "jadwal tidak valid");
    r = await buatPtd(A.access_token, T.id, { tim_a_id: tim.FTU.id, tim_b_id: tim.FKG.id, jadwal: j(10), skor_a: 1, skor_b: 0 });
    expectStatus(r, 400, "skor pada status terjadwal");
    r = await buatPtd(A.access_token, T.id, { tim_a_id: tim.FTU.id, tim_b_id: tim.FKG.id, jadwal: j(10), status: "selesai", skor_a: 1 });
    expectStatus(r, 400, "selesai tanpa skor_b");
    r = await buatPtd(A.access_token, T.id, { tim_a_id: tim.FTU.id, tim_b_id: tim.FKG.id, jadwal: j(10), status: "selesai", skor_a: -1, skor_b: 0 });
    expectStatus(r, 400, "skor negatif");
    expectStatus(await buatPtd(P.access_token, T.id, { tim_a_id: tim.FTU.id, tim_b_id: tim.FKG.id, jadwal: j(10) }), 403, "peserta menjadwalkan");
    expectStatus(await buatPtd(B.access_token, T.id, { tim_a_id: tim.FTU.id, tim_b_id: tim.FKG.id, jadwal: j(10) }), 403, "bukan pemilik menjadwalkan");

    // Jadwalkan 6 pertandingan, lalu isi skor 5 di antaranya (data sama dengan seed.sql)
    const jadwal = [
      ["FTU", "FKG", 3, 2, 10], ["IFC", "HKB", 1, 1, 10], ["FTU", "IFC", 0, 0, 13],
      ["FKG", "HKB", 2, 1, 13], ["HKB", "FTU", 0, 4, 16], ["IFC", "FKG", null, null, 16]
    ];
    const ptd = [];
    for (const [a, b, , , hari] of jadwal) {
      r = await buatPtd(A.access_token, T.id, { tim_a_id: tim[a].id, tim_b_id: tim[b].id, jadwal: j(String(hari)), lokasi: "Lapangan A", putaran: 1 });
      expectStatus(r, 201, `jadwalkan ${a}-${b}`);
      assert.equal(r.body.data.status, "terjadwal");
      assert.equal(r.body.data.skor_a, null);
      assert.equal(r.body.data.tim_a.singkatan, a);
      ptd.push(r.body.data);
    }

    r = await call("GET", `/turnamen/${T.id}/klasemen`, { token: P.access_token });
    expectStatus(r, 200, "klasemen awal");
    assert.equal(r.body.data.length, 4);
    assert.ok(r.body.data.every((x) => x.poin === 0 && x.main === 0), "belum ada yang selesai");

    for (let i = 0; i < jadwal.length; i++) {
      const [, , sa, sb] = jadwal[i];
      if (sa === null) continue;
      r = await call("PUT", `/pertandingan/${ptd[i].id}`, { token: A.access_token, body: { status: "selesai", skor_a: sa, skor_b: sb } });
      expectStatus(r, 200, `isi skor ${i}`);
    }
    expectStatus(await call("PUT", `/pertandingan/${ptd[0].id}`, { token: P.access_token, body: { status: "selesai", skor_a: 9, skor_b: 9 } }), 403, "peserta mengisi skor");
    expectStatus(await call("PUT", `/pertandingan/${ptd[0].id}`, { token: B.access_token, body: { status: "selesai", skor_a: 9, skor_b: 9 } }), 403, "bukan pemilik mengisi skor");

    const ringkas = (rows) => rows.map((x) => [x.peringkat, x.singkatan, x.main, x.menang, x.seri, x.kalah, x.gol_memasukkan, x.gol_kemasukan, x.selisih_gol, x.poin]);
    r = await call("GET", `/turnamen/${T.id}/klasemen`, { token: P.access_token });
    assert.deepEqual(ringkas(r.body.data), [
      [1, "FTU", 3, 2, 1, 0, 7, 2, 5, 7],
      [2, "FKG", 2, 1, 0, 1, 4, 4, 0, 3],
      [3, "IFC", 2, 0, 2, 0, 1, 1, 0, 2],
      [4, "HKB", 3, 0, 1, 2, 2, 7, -5, 1]
    ]);

    // Koreksi skor: FTU-FKG 3-2 menjadi 0-5 -> klasemen dihitung ulang
    r = await call("PUT", `/pertandingan/${ptd[0].id}`, { token: A.access_token, body: { skor_a: 0, skor_b: 5 } });
    expectStatus(r, 200, "koreksi skor");
    assert.equal(r.body.data.status, "selesai", "status tetap selesai");
    r = await call("GET", `/turnamen/${T.id}/klasemen`, { token: P.access_token });
    assert.equal(r.body.data[0].singkatan, "FKG", "FKG naik ke puncak setelah koreksi");
    assert.equal(r.body.data.find((x) => x.singkatan === "FKG").poin, 6);

    // Ubah ke ditunda: skor lama otomatis dikosongkan dan tidak dihitung
    r = await call("PUT", `/pertandingan/${ptd[0].id}`, { token: A.access_token, body: { status: "ditunda" } });
    expectStatus(r, 200, "tunda");
    assert.equal(r.body.data.skor_a, null);
    r = await call("GET", `/turnamen/${T.id}/klasemen`, { token: P.access_token });
    assert.equal(r.body.data.find((x) => x.singkatan === "FTU").main, 2);

    // Kembalikan seperti semula agar sama dengan seed
    expectStatus(await call("PUT", `/pertandingan/${ptd[0].id}`, { token: A.access_token, body: { status: "selesai", skor_a: 3, skor_b: 2 } }), 200);
    expectStatus(await call("PUT", `/pertandingan/${ptd[0].id}`, { token: A.access_token, body: { status: "selesai", skor_a: 3 , skor_b: null } }), 400, "selesai dengan skor_b null");

    // Daftar & pencarian pertandingan
    r = await call("GET", `/turnamen/${T.id}/pertandingan`, { token: P.access_token });
    assert.equal(r.body.data.length, 6);
    assert.equal(r.body.pagination.total, 6);
    assert.ok(r.body.data.every((x, i, arr) => i === 0 || new Date(arr[i - 1].jadwal) <= new Date(x.jadwal)), "urut jadwal");
    r = await call("GET", `/turnamen/${T.id}/pertandingan?q=garuda`, { token: P.access_token });
    assert.equal(r.body.data.length, 3, "cari nama tim di tim A atau tim B");
    r = await call("GET", `/turnamen/${T.id}/pertandingan?status=terjadwal`, { token: P.access_token });
    assert.equal(r.body.data.length, 1);
    r = await call("GET", `/pertandingan/${ptd[0].id}`, { token: P.access_token });
    expectStatus(r, 200, "detail pertandingan");
    assert.equal(r.body.data.tim_b.nama, "FK Garuda");

    // Tim yang sudah bertanding tidak bisa dihapus
    r = await call("DELETE", `/tim/${tim.FTU.id}`, { token: A.access_token });
    expectStatus(r, 409, "hapus tim yang punya pertandingan");
    expectStatus(await call("DELETE", `/tim/${tim.FTU.id}`, { token: B.access_token }), 403, "bukan pemilik menghapus tim");

    // Hapus pertandingan -> klasemen dihitung ulang
    expectStatus(await call("DELETE", `/pertandingan/${ptd[4].id}`, { token: A.access_token }), 200, "hapus pertandingan");
    r = await call("GET", `/turnamen/${T.id}/klasemen`, { token: P.access_token });
    assert.equal(r.body.data.find((x) => x.singkatan === "HKB").main, 2);
    expectStatus(await call("GET", `/pertandingan/${ptd[4].id}`, { token: P.access_token }), 404, "sudah terhapus");

    // ---------- Pengumuman ----------
    r = await call("POST", `/turnamen/${T.id}/pengumuman`, { token: A.access_token, body: { judul: "Jadwal Pekan 1", isi: "Mulai pukul 15.00 WIB." } });
    expectStatus(r, 201, "buat pengumuman");
    const pg1 = r.body.data;
    assert.equal(pg1.penulis.nama, "PanitiaA", "penulis diisi server");
    assert.ok(pg1.dibuat_pada);
    await new Promise((x) => setTimeout(x, 15));
    r = await call("POST", `/turnamen/${T.id}/pengumuman`, { token: A.access_token, body: { judul: "Aturan", isi: "Wajib sepatu futsal." } });
    expectStatus(r, 201);
    expectStatus(await call("POST", `/turnamen/${T.id}/pengumuman`, { token: A.access_token, body: { judul: "x".repeat(101), isi: "a" } }), 400, "judul > 100");
    expectStatus(await call("POST", `/turnamen/${T.id}/pengumuman`, { token: A.access_token, body: { judul: "ok", isi: "a".repeat(1001) } }), 400, "isi > 1000");
    expectStatus(await call("POST", `/turnamen/${T.id}/pengumuman`, { token: P.access_token, body: { judul: "a", isi: "b" } }), 403, "peserta membuat pengumuman");
    expectStatus(await call("POST", `/turnamen/${T.id}/pengumuman`, { token: B.access_token, body: { judul: "a", isi: "b" } }), 403, "bukan pemilik membuat pengumuman");
    r = await call("GET", `/turnamen/${T.id}/pengumuman`, { token: P.access_token });
    assert.deepEqual(r.body.data.map((x) => x.judul), ["Aturan", "Jadwal Pekan 1"], "terbaru lebih dulu");
    r = await call("GET", `/turnamen/${T.id}/pengumuman?q=sepatu`, { token: P.access_token });
    assert.equal(r.body.data.length, 1, "cari di isi");
    r = await call("PUT", `/pengumuman/${pg1.id}`, { token: A.access_token, body: { judul: "Jadwal Pekan 1 (revisi)" } });
    expectStatus(r, 200, "ubah pengumuman");
    assert.equal(r.body.data.isi, "Mulai pukul 15.00 WIB.");
    expectStatus(await call("PUT", `/pengumuman/${pg1.id}`, { token: B.access_token, body: { judul: "x" } }), 403);
    expectStatus(await call("DELETE", `/pengumuman/${pg1.id}`, { token: P.access_token }), 403);
    expectStatus(await call("DELETE", `/pengumuman/${pg1.id}`, { token: A.access_token }), 200, "hapus pengumuman");
    expectStatus(await call("DELETE", `/pengumuman/${pg1.id}`, { token: A.access_token }), 404, "hapus lagi");

    // ---------- Detail turnamen ----------
    r = await call("GET", `/turnamen/${T.id}`, { token: P.access_token });
    assert.equal(r.body.data.jumlah_tim, 4);
    assert.equal(r.body.data.jumlah_pertandingan, 5);
    assert.equal(r.body.data.panitia.nama, "PanitiaA");

    // ---------- Refresh token & logout ----------
    r = await call("POST", "/auth/refresh", { body: {} });
    expectStatus(r, 400, "refresh tanpa token");
    r = await call("POST", "/auth/refresh", { body: { refresh_token: "ngawur" } });
    expectStatus(r, 401, "refresh token ngawur");

    r = await call("POST", "/auth/refresh", { body: { refresh_token: A.refresh_token } });
    expectStatus(r, 200, "refresh");
    const A2 = r.body.data;
    assert.notEqual(A2.refresh_token, A.refresh_token, "refresh token diputar");
    expectStatus(await call("GET", "/turnamen", { token: A2.access_token }), 200, "access token baru berfungsi");
    r = await call("POST", "/auth/refresh", { body: { refresh_token: A.refresh_token } });
    expectStatus(r, 401, "refresh token lama sudah dicabut");

    // Dua permintaan bersamaan dengan token yang sama: hanya satu yang boleh berhasil
    const [x1, x2] = await Promise.all([
      call("POST", "/auth/refresh", { body: { refresh_token: A2.refresh_token } }),
      call("POST", "/auth/refresh", { body: { refresh_token: A2.refresh_token } })
    ]);
    assert.deepEqual([x1.status, x2.status].sort(), [200, 401], "rotasi atomik");
    const A3 = (x1.status === 200 ? x1 : x2).body.data;

    r = await call("POST", "/auth/logout", { token: A3.access_token, body: { refresh_token: A3.refresh_token } });
    expectStatus(r, 200, "logout");
    expectStatus(await call("POST", "/auth/refresh", { body: { refresh_token: A3.refresh_token } }), 401, "refresh setelah logout");
    expectStatus(await call("POST", "/auth/logout", { body: { refresh_token: A3.refresh_token } }), 401, "logout tanpa access token");

    // Hash refresh token di database, bukan token asli
    const baris = await db.RefreshToken.findAll({ where: { dicabut_pada: null }, limit: 50 });
    assert.ok(baris.every((x) => x.token_hash.length === 64 && x.token_hash !== A.refresh_token));

    // ---------- Hapus turnamen (CASCADE) ----------
    expectStatus(await call("DELETE", `/turnamen/${T.id}`, { token: P.access_token }), 403, "peserta menghapus turnamen");
    expectStatus(await call("DELETE", `/turnamen/${T.id}`, { token: B.access_token }), 403, "bukan pemilik menghapus turnamen");
    const A4 = await login(emailA);
    expectStatus(await call("DELETE", `/turnamen/${T.id}`, { token: A4.access_token }), 200, "pemilik menghapus turnamen");
    expectStatus(await call("GET", `/turnamen/${T.id}`, { token: P.access_token }), 404, "turnamen terhapus");
    expectStatus(await call("GET", `/tim/${tim.FTU.id}`, { token: P.access_token }), 404, "tim ikut terhapus");
    expectStatus(await call("GET", `/pertandingan/${ptd[0].id}`, { token: P.access_token }), 404, "pertandingan ikut terhapus");
    assert.equal(await db.Pemain.count({ where: { id: pemain1.id } }), 0, "pemain ikut terhapus");
    expectStatus(await call("DELETE", `/turnamen/${TB.id}`, { token: B.access_token }), 200);

    // ---------- Lain-lain ----------
    r = await call("POST", "/auth/login", { raw: "{rusak" });
    expectStatus(r, 400, "JSON rusak");
    assert.equal(r.body.success, false);
    expectStatus(await call("GET", "/tidak-ada", { token: A4.access_token }), 404, "route tak dikenal");
  } finally {
    await db.User.destroy({ where: { email: createdUsers } }).catch((e) => console.error("cleanup:", e.message));
    await new Promise((r) => server.close(r));
    await db.sequelize.close();
  }
});
