# TurnamenKu API (0230_TurnamenKu_PWS)

Backend REST API untuk **TurnamenKu**, aplikasi manajemen turnamen liga dengan klasemen otomatis.
Project akhir mata kuliah Pengembangan Web Service. Kebutuhan mengacu pada dokumen SRS TurnamenKu v1.1
(dibuat untuk mata kuliah Pengembangan Aplikasi Mobile) dan diimplementasikan sebagai Web Service dengan
Express.js, PostgreSQL, dan Sequelize.

| | |
|---|---|
| Nama / NIM | Jovan Razan Praditya / 20240140230 |
| Repository | https://github.com/vannn-tech/0230_TurnamenKu_PWS |
| Link Vercel (API) | https://0230-turnamen-ku-pws.vercel.app |
| Swagger UI | https://0230-turnamen-ku-pws.vercel.app/api-docs |
| ERD (Google Docs) | https://docs.google.com/document/d/14LbDqORNSCTMeC_J_KwA37ZZ0bp4qe--/edit?usp=sharing |
| Use Case (Google Docs) | https://docs.google.com/document/d/1Z320GBHtI_X934fuz9Q0L60E5JvlXM-S/edit?usp=sharing |

## Teknologi
Node.js, Express 5, PostgreSQL (Supabase), Sequelize, JWT (`jsonwebtoken`), `bcrypt`, Swagger UI / OpenAPI 3.0.3, Vercel.

## Fitur
- **Autentikasi**: register, login, JWT access token (15 menit), refresh token (7 hari, hanya hash yang disimpan, diputar setiap dipakai), logout.
- **Otorisasi**: peran `panitia` dan `peserta`. Panitia hanya dapat mengubah turnamen miliknya sendiri (403 bila bukan pemilik).
- **5 fitur CRUDS**: Turnamen, Tim, Pemain, Pertandingan (termasuk input skor), Pengumuman. Semua memiliki Search (`q`) dan pagination.
- **Klasemen otomatis**: dihitung setiap diminta dari pertandingan berstatus `selesai` (menang 3, seri 1, kalah 0).
- **Validasi input**, status HTTP yang konsisten (200, 201, 400, 401, 403, 404, 409, 503, 500), dan format respons seragam.
- **Dokumentasi Swagger** di `/api-docs` (28 endpoint, skema Bearer Token). File Swagger UI disimpan di `public/swagger`, bukan dari CDN.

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
├── public/swagger/           # file Swagger UI (dimuat dari domain sendiri)
├── screenshots/              # bukti deployment dan pengujian
├── database/                 # schema.sql, seed.sql
└── tests/                    # unit test klasemen, smoke test Swagger, test integrasi
```

## Database (7 tabel)
`users`, `refresh_tokens`, `turnamen`, `tim`, `pemain`, `pertandingan`, `pengumuman`.
Relasi satu-ke-banyak, aturan hapus sesuai SRS Tabel 13. Klasemen tidak disimpan sebagai tabel.

![ERD](docs/diagram/ERD_TurnamenKu.png)

## Use Case

![Use Case](docs/diagram/UseCase_TurnamenKu.png)

## Menjalankan di lokal
1. Install Node.js (LTS) dan PostgreSQL, lalu buat database kosong `turnamenku` di pgAdmin.
2. `npm install`
3. Salin `.env.example` menjadi `.env` (`copy .env.example .env` di Windows), lalu isi password PostgreSQL, `JWT_SECRET`, dan `PANITIA_CODE`.
4. `npm start` (tabel dibuat otomatis saat request pertama ke `/api`).
5. Buka http://localhost:3000/api-docs
6. (Opsional) isi data uji: jalankan `database/seed.sql` di pgAdmin Query Tool.

Menjalankan test: `npm test` (unit dan smoke test, tanpa database). Test lengkap ke database: `RUN_INTEGRATION=1 npm test`
(PowerShell: `$env:RUN_INTEGRATION=1; npm test`).

## Akun uji lokal (dari `database/seed.sql`, password `Password123`)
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
Tabel dibuat otomatis pada request pertama. Jalankan `database/seed.sql` di Supabase SQL Editor untuk data uji (opsional).

### Bukti deployment dan pengujian
Semua pengujian dilakukan pada API yang sudah online di Vercel (`https://0230-turnamen-ku-pws.vercel.app`) dengan database Supabase.
Nilai rahasia (kode panitia dan refresh token) disamarkan.

**1. Dashboard Vercel**: deployment berstatus Ready pada environment Production.

![Dashboard Vercel](screenshots/01-vercel-dashboard.png)

**2. Swagger UI online**: dokumentasi 28 endpoint di `/api-docs`.

![Swagger UI online](screenshots/02-swagger-online.png)

**3. Login (200)**: mengembalikan `access_token` dan `refresh_token`.

![Login 200](screenshots/03-login-200.png)

**4. GET `/api/turnamen` (200)**: daftar turnamen dengan Bearer token dan pagination.

![GET turnamen 200](screenshots/04-get-turnamen-200.png)

**5. POST `/api/turnamen` oleh Panitia (201)**: turnamen berhasil dibuat.

![POST turnamen 201](screenshots/05-post-turnamen-201.png)

**6. POST `/api/turnamen` oleh Peserta (403)**: otorisasi berdasarkan peran menolak akses.

![Peserta 403](screenshots/06-peserta-403.png)

**7. GET `/api/turnamen/1/klasemen` (200)**: klasemen dihitung otomatis dari pertandingan selesai (FT United 3 poin, FK Garuda 0 poin).

![Klasemen 200](screenshots/07-klasemen-200.png)

## Progres mingguan
Riwayat lengkap ada di tab Commits repository. Berikut ringkasan pekerjaan per tahap.

| Tahap | Pekerjaan | Commit terkait |
|---|---|---|
| 1 | Setup project, konfigurasi database, model Sequelize, server Express dan penanganan error | `feat: server Express dan penanganan error ...` |
| 2 | Autentikasi (register, login, refresh token, logout), middleware JWT dan peran | `feat: ...` (auth, middleware) |
| 3 | CRUDS Turnamen, Tim, Pemain | `feat: CRUDS tim`, `feat: CRUDS pemain` |
| 4 | CRUDS Pertandingan dan input skor, klasemen otomatis, Pengumuman, routing 28 endpoint | `feat: CRUDS pertandingan dan input skor`, `feat: klasemen otomatis`, `feat: CRUDS pengumuman`, `feat: routing 28 endpoint` |
| 5 | Dokumentasi OpenAPI dan Swagger UI, schema.sql, seed.sql | `docs: spesifikasi OpenAPI`, `docs: Swagger UI`, `feat: skema database SQL`, `feat: data uji` |
| 6 | Pengujian: unit test klasemen, smoke test Swagger, test integrasi API | `test: unit test klasemen dan smoke test Swagger`, `test: test integrasi API` |
| 7 | Deployment Vercel + Supabase, ERD dan Use Case | `docs: tambah ERD dan use case` |
| 8 | Perbaikan Swagger (file lokal, tanpa CDN) dan finalisasi README | `fix: muat Swagger UI dari file lokal`, `docs: README final` |

## Catatan keselarasan dengan SRS
- SRS menyebut MySQL; sesuai ketentuan mata kuliah Web Service, database yang dipakai adalah PostgreSQL. Nama tabel, kolom, dan aturan relasi mengikuti kamus data SRS.
- Fitur khusus aplikasi Android (Navigation Compose, DataStore, logo tim lokal, ekspor CSV lokal) berada di sisi klien dan tidak termasuk backend ini.
