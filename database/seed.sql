-- =====================================================================
-- TurnamenKu - data uji (fiktif). Jalankan SETELAH tabel ada
-- (jalankan aplikasi sekali, atau jalankan database/schema.sql).
--
-- Akun uji (password keduanya: Password123)
--   panitia@example.com   peran panitia
--   peserta@example.com   peran peserta
--
-- Klasemen yang benar untuk data ini (REQ-QUAL-3), dihitung manual:
--   1. FT United       M3 Mn2 S1 K0  GM7 GK2 SG+5  Poin 7
--   2. FK Garuda       M2 Mn1 S0 K1  GM4 GK4 SG0   Poin 3
--   3. Informatika FC  M2 Mn0 S2 K0  GM1 GK1 SG0   Poin 2
--   4. Hukum Bersatu   M3 Mn0 S1 K2  GM2 GK7 SG-5  Poin 1
-- =====================================================================

INSERT INTO users (id, nama, email, password_hash, peran) VALUES
  (1, 'Panitia Uji',  'panitia@example.com', '$2b$10$SWPt1A2jUaB6xEk2fAqVYuB61XBNCQvP7DOwt5/wCO6lXXhZjcUBG', 'panitia'),
  (2, 'Peserta Uji',  'peserta@example.com', '$2b$10$SWPt1A2jUaB6xEk2fAqVYuB61XBNCQvP7DOwt5/wCO6lXXhZjcUBG', 'peserta')
ON CONFLICT (id) DO NOTHING;

INSERT INTO turnamen (id, panitia_id, nama, cabang, lokasi, tanggal_mulai, tanggal_selesai, deskripsi, status) VALUES
  (1, 1, 'Liga Futsal UMY 2026', 'Futsal', 'GOR UMY, Bantul', '2026-12-10', '2026-12-20', 'Liga antarfakultas.', 'berlangsung')
ON CONFLICT (id) DO NOTHING;

INSERT INTO tim (id, turnamen_id, nama, singkatan, asal_instansi, nama_manajer, kontak) VALUES
  (1, 1, 'FT United',      'FTU', 'Fakultas Teknik UMY',    'Rizky Pratama', '081234567890'),
  (2, 1, 'FK Garuda',      'FKG', 'Fakultas Kedokteran UMY', 'Dewi Lestari',  '081234567891'),
  (3, 1, 'Informatika FC', 'IFC', 'Prodi Informatika UMY',   'Bagas Wibowo',  NULL),
  (4, 1, 'Hukum Bersatu',  'HKB', 'Fakultas Hukum UMY',      'Sinta Maharani', '081234567893')
ON CONFLICT (id) DO NOTHING;

INSERT INTO pemain (id, tim_id, nama, nomor_punggung, posisi, aktif) VALUES
  (1, 1, 'Andi Saputra',   10, 'Pivot', TRUE),
  (2, 1, 'Budi Hartono',    1, 'Kiper', TRUE),
  (3, 2, 'Citra Anggraini', 7, 'Anchor', TRUE),
  (4, 3, 'Dimas Prakoso',   9, 'Flank', TRUE),
  (5, 4, 'Eko Susilo',      5, 'Anchor', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Jadwal dalam WIB (+07:00), tersimpan sebagai UTC
INSERT INTO pertandingan (id, turnamen_id, tim_a_id, tim_b_id, jadwal, lokasi, putaran, skor_a, skor_b, status) VALUES
  (1, 1, 1, 2, '2026-12-10 15:00:00+07', 'Lapangan A', 1, 3, 2, 'selesai'),
  (2, 1, 3, 4, '2026-12-10 16:30:00+07', 'Lapangan A', 1, 1, 1, 'selesai'),
  (3, 1, 1, 3, '2026-12-13 15:00:00+07', 'Lapangan A', 2, 0, 0, 'selesai'),
  (4, 1, 2, 4, '2026-12-13 16:30:00+07', 'Lapangan B', 2, 2, 1, 'selesai'),
  (5, 1, 4, 1, '2026-12-16 15:00:00+07', 'Lapangan A', 3, 0, 4, 'selesai'),
  (6, 1, 3, 2, '2026-12-16 16:30:00+07', 'Lapangan B', 3, NULL, NULL, 'terjadwal')
ON CONFLICT (id) DO NOTHING;

INSERT INTO pengumuman (id, turnamen_id, penulis_id, judul, isi) VALUES
  (1, 1, 1, 'Jadwal Pekan 1', 'Pertandingan dimulai pukul 15.00 WIB. Peserta harap hadir 30 menit sebelumnya.')
ON CONFLICT (id) DO NOTHING;

-- Sinkronkan penghitung ID agar INSERT berikutnya tidak bentrok dengan data di atas
SELECT setval(pg_get_serial_sequence('users', 'id'),        (SELECT MAX(id) FROM users));
SELECT setval(pg_get_serial_sequence('turnamen', 'id'),     (SELECT MAX(id) FROM turnamen));
SELECT setval(pg_get_serial_sequence('tim', 'id'),          (SELECT MAX(id) FROM tim));
SELECT setval(pg_get_serial_sequence('pemain', 'id'),       (SELECT MAX(id) FROM pemain));
SELECT setval(pg_get_serial_sequence('pertandingan', 'id'), (SELECT MAX(id) FROM pertandingan));
SELECT setval(pg_get_serial_sequence('pengumuman', 'id'),   (SELECT MAX(id) FROM pengumuman));
