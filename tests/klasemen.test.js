// Unit test perhitungan klasemen (tanpa database). Jalankan: npm test
const assert = require("node:assert/strict");
const test = require("node:test");
const { hitungKlasemen } = require("../utils/klasemen");

const tim = [
  { id: 1, nama: "FT United", singkatan: "FTU" },
  { id: 2, nama: "FK Garuda", singkatan: "FKG" },
  { id: 3, nama: "Informatika FC", singkatan: "IFC" },
  { id: 4, nama: "Hukum Bersatu", singkatan: "HKB" }
];
const m = (a, b, sa, sb, status = "selesai") => ({ tim_a_id: a, tim_b_id: b, skor_a: sa, skor_b: sb, status });

test("klasemen sama dengan hitungan manual pada data seed", () => {
  const hasil = hitungKlasemen(tim, [m(1, 2, 3, 2), m(3, 4, 1, 1), m(1, 3, 0, 0), m(2, 4, 2, 1), m(4, 1, 0, 4)]);
  const ringkas = hasil.map((r) => [r.peringkat, r.nama, r.main, r.menang, r.seri, r.kalah, r.gol_memasukkan, r.gol_kemasukan, r.selisih_gol, r.poin]);
  assert.deepEqual(ringkas, [
    [1, "FT United", 3, 2, 1, 0, 7, 2, 5, 7],
    [2, "FK Garuda", 2, 1, 0, 1, 4, 4, 0, 3],
    [3, "Informatika FC", 2, 0, 2, 0, 1, 1, 0, 2],
    [4, "Hukum Bersatu", 3, 0, 1, 2, 2, 7, -5, 1]
  ]);
});

test("tim yang belum bertanding tetap tampil dengan nilai 0, urut abjad", () => {
  const hasil = hitungKlasemen(tim, []);
  assert.equal(hasil.length, 4);
  assert.deepEqual(hasil.map((r) => r.nama), ["FK Garuda", "FT United", "Hukum Bersatu", "Informatika FC"]);
  assert.ok(hasil.every((r) => r.poin === 0 && r.main === 0 && r.selisih_gol === 0));
});

test("pertandingan terjadwal dan ditunda tidak dihitung", () => {
  const hasil = hitungKlasemen(tim, [m(1, 2, null, null, "terjadwal"), m(3, 4, null, null, "ditunda")]);
  assert.ok(hasil.every((r) => r.main === 0));
});

test("tie-break: poin sama -> selisih gol -> gol memasukkan -> nama", () => {
  // Semua menang sekali: poin 3. Selisih gol dan gol memasukkan menentukan urutan.
  const t = [
    { id: 1, nama: "Alpha", singkatan: "ALP" }, { id: 2, nama: "Bravo", singkatan: "BRV" },
    { id: 3, nama: "Charlie", singkatan: "CHA" }, { id: 4, nama: "Delta", singkatan: "DEL" }
  ];
  const hasil = hitungKlasemen(t, [m(1, 2, 1, 0), m(3, 4, 5, 3)]);
  // Charlie: SG+2 GM5, Alpha: SG+1 GM1 -> Charlie di atas Alpha. Bravo SG-1, Delta SG-2.
  assert.deepEqual(hasil.map((r) => r.nama), ["Charlie", "Alpha", "Bravo", "Delta"]);

  // SG sama (+1): GM lebih besar menang
  const hasil2 = hitungKlasemen(t, [m(1, 2, 1, 0), m(3, 4, 4, 3)]);
  assert.deepEqual(hasil2.slice(0, 2).map((r) => r.nama), ["Charlie", "Alpha"]);

  // Semua sama persis -> abjad
  const hasil3 = hitungKlasemen(t, [m(1, 2, 1, 1), m(3, 4, 1, 1)]);
  assert.deepEqual(hasil3.map((r) => r.nama), ["Alpha", "Bravo", "Charlie", "Delta"]);
});
