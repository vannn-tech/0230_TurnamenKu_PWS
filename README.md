# TurnamenKu API (0230_TurnamenKu_PWS)

Backend REST API untuk **TurnamenKu**, aplikasi manajemen turnamen liga dengan klasemen otomatis.
Project akhir mata kuliah Pengembangan Web Service. Kebutuhan mengacu pada dokumen SRS TurnamenKu v1.1
(dibuat untuk mata kuliah Pengembangan Aplikasi Mobile) dan diimplementasikan sebagai Web Service dengan
Express.js, PostgreSQL, dan Sequelize.

| | |
|---|---|
| Nama / NIM | Jovan Razan Praditya / 20240140230 |
| Link Vercel (API) | https://GANTI-DENGAN-LINK-VERCEL.vercel.app |
| Swagger UI | https://GANTI-DENGAN-LINK-VERCEL.vercel.app/api-docs |
| ERD (Google Docs) | GANTI-DENGAN-LINK-GDOCS |
| Use Case (Google Docs) | GANTI-DENGAN-LINK-GDOCS |

## Teknologi
Node.js, Express 5, PostgreSQL (Supabase), Sequelize, JWT (`jsonwebtoken`), `bcrypt`, Swagger UI / OpenAPI 3.0.3, Vercel.

## Fitur
- **Autentikasi**: register, login, JWT access token (15 menit), refresh token (7 hari, hanya hash yang disimpan, diputar setiap dipakai), logout.
- **Otorisasi**: peran `panitia` dan `peserta`. Panitia hanya dapat mengubah turnamen miliknya sendiri (403 bila bukan pemilik).
- **5 fitur CRUDS**: Turnamen, Tim, Pemain, Pertandingan (termasuk input skor), Pengumuman. Semua memiliki Search (`q`) dan pagination.
- **Klasemen otomatis**: dihitung setiap diminta dari pertandingan berstatus `selesai` (menang 3, seri 1, kalah 0).
- **Validasi input**, status HTTP yang konsisten (200, 201, 400, 401, 403, 404, 409, 503, 500), dan format respons seragam.
- **Dokumentasi Swagger** di `/api-docs` (28 endpoint, skema Bearer Token).

## Struktur proyek
```
0230_TurnamenKu_PWS/
├── index.js                  # app Express (diekspor untuk Vercel)
├── config/                   # config.js (development/production), db.js
├── models/                   # 7 model Sequelize + asosiasi
├── controller/               # auth, turnamen, tim, pemain, pertandingan, klasemen, pengumuman
├── routes/api.js             # 28 endpoint
├── middleware/               # auth (JWT, peran), ownership, errorHandler
├── utils/                    # validator, pagination, token, klasemen, response
├── docs/                     # openapi.js, swagger.js, diagram/ (ERD, Use Case)
├── database/                 # schema.sql, seed.sql
└── tests/                    # unit test klasemen, smoke test Swagger, test integrasi
```

## Database (7 tabel)
`users`, `refresh_tokens`, `turnamen`, `tim`, `pemain`, `pertandingan`, `pengumuman`.
Relasi satu-ke-banyak, aturan hapus sesuai SRS Tabel 13. Klasemen tidak disimpan sebagai tabel.

![ERD](docs/diagram/ERD_TurnamenKu.png)

## Menjalankan di lokal
1. Install Node.js (LTS) dan PostgreSQL, lalu buat database kosong `turnamenku` di pgAdmin.
2. `npm install`
3. Salin `.env.example` menjadi `.env` (`copy .env.example .env` di Windows), lalu isi password PostgreSQL, `JWT_SECRET`, dan `PANITIA_CODE`.
4. `npm start` (tabel dibuat otomatis saat request pertama ke `/api`).
5. Buka http://localhost:3000/api-docs
6. (Opsional) isi data uji: jalankan `database/seed.sql` di pgAdmin Query Tool.

Menjalankan test: `npm test` (unit dan smoke test, tanpa database). Test lengkap ke database: `RUN_INTEGRATION=1 npm test`
(PowerShell: `$env:RUN_INTEGRATION=1; npm test`).

## Akun uji (dari `database/seed.sql`, password `Password123`)
| Peran | Email |
|---|---|
| Panitia | panitia@example.com |
| Peserta | peserta@example.com |

## Daftar endpoint
Base path: `/api`. "Login" = pengguna terautentikasi dengan peran apa pun.

| Metode | Endpoint | Akses |
|---|---|---|
| POST | `/auth/register` | Publik |
| POST | `/auth/login` | Publik |
| POST | `/auth/refresh` | Refresh token |
| POST | `/auth/logout` | Login |
| GET | `/turnamen?q=&status=&page=&limit=` | Login |
| GET | `/turnamen/{id}` | Login |
| POST | `/turnamen` | Panitia |
| PUT / DELETE | `/turnamen/{id}` | Panitia pemilik |
| GET | `/turnamen/{id}/tim?q=` | Login |
| POST | `/turnamen/{id}/tim` | Panitia pemilik |
| GET | `/tim/{id}` | Login |
| PUT / DELETE | `/tim/{id}` | Panitia pemilik |
| GET | `/tim/{id}/pemain?q=` | Login |
| POST | `/tim/{id}/pemain` | Panitia pemilik |
| PUT / DELETE | `/pemain/{id}` | Panitia pemilik |
| GET | `/turnamen/{id}/pertandingan?q=&status=` | Login |
| POST | `/turnamen/{id}/pertandingan` | Panitia pemilik |
| GET | `/pertandingan/{id}` | Login |
| PUT / DELETE | `/pertandingan/{id}` | Panitia pemilik |
| GET | `/turnamen/{id}/klasemen` | Login |
| GET | `/turnamen/{id}/pengumuman?q=` | Login |
| POST | `/turnamen/{id}/pengumuman` | Panitia pemilik |
| PUT / DELETE | `/pengumuman/{id}` | Panitia pemilik |

Format respons: `{ "success": true, "message": "...", "data": ... }`. Daftar menambahkan `pagination`.
Error: `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }] }`.

## Cara mencoba (Swagger atau Postman)
1. `POST /auth/login` dengan akun uji, salin `access_token`.
2. Swagger: klik **Authorize**, tempel token saja. Postman: tab Authorization, tipe Bearer Token.
3. Bila token kedaluwarsa (401 "Token kedaluwarsa."), panggil `POST /auth/refresh` dengan `refresh_token`.
4. Contoh mengisi skor: `PUT /pertandingan/6` body `{"status":"selesai","skor_a":2,"skor_b":2}`, lalu `GET /turnamen/1/klasemen`.

## Deployment (Vercel + Supabase)
Environment Variables di Vercel: `POSTGRES_URL` (dari Supabase), `JWT_SECRET`, `JWT_EXPIRES=15m`, `PANITIA_CODE`.
Tabel dibuat otomatis pada request pertama. Jalankan `database/seed.sql` di Supabase SQL Editor untuk data uji.

### Bukti deployment dan pengujian
> Ganti bagian ini dengan screenshot milik sendiri (lihat PANDUAN_PENGERJAAN.md).

| Bukti | Screenshot |
|---|---|
| Dashboard Vercel (status Ready, domain) | `![Dashboard Vercel](screenshots/vercel-dashboard.png)` |
| Swagger UI online | `![Swagger](screenshots/swagger.png)` |
| Postman: login | `![Login](screenshots/postman-login.png)` |
| Postman: GET turnamen (dengan token) | `![GET turnamen](screenshots/postman-get-turnamen.png)` |
| Postman: POST turnamen oleh Panitia (201) | `![POST turnamen](screenshots/postman-post-turnamen.png)` |
| Postman: POST oleh Peserta (403) | `![403](screenshots/postman-403.png)` |
| Postman: klasemen | `![Klasemen](screenshots/postman-klasemen.png)` |

## Progres mingguan
| Minggu | Pertemuan | Pekerjaan | Commit |
|---|---|---|---|
| 1 | 9 | Setup project, konfigurasi database, model Sequelize | `hash` |
| 2 | 10 | Autentikasi (register, login, refresh token, logout) dan middleware | `hash` |
| 3 | 11 | CRUDS Turnamen, Tim, Pemain | `hash` |
| 4 | 12 | CRUDS Pertandingan, klasemen otomatis, Pengumuman | `hash` |
| 5 | 13 | Swagger/OpenAPI, schema.sql, seed.sql | `hash` |
| 6 | 14 | Pengujian dan perbaikan | `hash` |
| 7 | 15 | Deployment Vercel + Supabase | `hash` |
| 8 | 16 | Finalisasi README dan dokumentasi | `hash` |

## Catatan keselarasan dengan SRS
- SRS menyebut MySQL; sesuai ketentuan mata kuliah Web Service, database yang dipakai adalah PostgreSQL. Nama tabel, kolom, dan aturan relasi mengikuti kamus data SRS.
- Fitur khusus aplikasi Android (Navigation Compose, DataStore, logo tim lokal, ekspor CSV lokal) berada di sisi klien dan tidak termasuk backend ini.
