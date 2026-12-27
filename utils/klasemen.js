// Menghitung klasemen dari pertandingan berstatus "selesai" (REQ-KLS-1 sampai REQ-KLS-5).
// Fungsi murni tanpa akses database supaya mudah diuji.

const POIN_MENANG = 3;
const POIN_SERI = 1;

function hitungKlasemen(daftarTim, pertandinganSelesai) {
  const tabel = new Map();

  // Tim yang belum bertanding tetap tampil dengan nilai 0 (REQ-KLS-5)
  for (const t of daftarTim) {
    tabel.set(t.id, {
      tim_id: t.id,
      nama: t.nama,
      singkatan: t.singkatan,
      main: 0,
      menang: 0,
      seri: 0,
      kalah: 0,
      gol_memasukkan: 0,
      gol_kemasukan: 0,
      selisih_gol: 0,
      poin: 0
    });
  }

  for (const p of pertandinganSelesai) {
    if (p.status !== "selesai" || p.skor_a === null || p.skor_b === null) continue;
    const a = tabel.get(p.tim_a_id);
    const b = tabel.get(p.tim_b_id);
    if (!a || !b) continue;

    a.main++; b.main++;
    a.gol_memasukkan += p.skor_a; a.gol_kemasukan += p.skor_b;
    b.gol_memasukkan += p.skor_b; b.gol_kemasukan += p.skor_a;

    if (p.skor_a > p.skor_b) { a.menang++; b.kalah++; a.poin += POIN_MENANG; }
    else if (p.skor_a < p.skor_b) { b.menang++; a.kalah++; b.poin += POIN_MENANG; }
    else { a.seri++; b.seri++; a.poin += POIN_SERI; b.poin += POIN_SERI; }
  }

  const baris = [...tabel.values()];
  for (const r of baris) r.selisih_gol = r.gol_memasukkan - r.gol_kemasukan;

  // REQ-KLS-4: poin, selisih gol, gol memasukkan (menurun), lalu nama (abjad)
  baris.sort(
    (x, y) =>
      y.poin - x.poin ||
      y.selisih_gol - x.selisih_gol ||
      y.gol_memasukkan - x.gol_memasukkan ||
      x.nama.localeCompare(y.nama, "id")
  );

  return baris.map((r, i) => ({ peringkat: i + 1, ...r }));
}

module.exports = { hitungKlasemen };
