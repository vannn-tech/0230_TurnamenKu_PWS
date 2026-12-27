// Spesifikasi OpenAPI 3.0.3 untuk TurnamenKu API (28 endpoint, sesuai Tabel 5 SRS).
// Dibuat dengan fungsi bantu agar tidak berulang; hasilnya disajikan oleh docs/swagger.js.

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const resp = (name) => ({ $ref: `#/components/responses/${name}` });

const envelope = (data, extra = {}) => ({
  type: "object",
  properties: {
    success: { type: "boolean", example: true },
    message: { type: "string" },
    data,
    ...extra
  }
});
const listOf = (schemaName) =>
  envelope({ type: "array", items: ref(schemaName) }, { pagination: ref("Pagination") });

const json = (schema) => ({ "application/json": { schema } });
const idParam = (description) => ({
  name: "id", in: "path", required: true, description, schema: { type: "integer", minimum: 1, example: 1 }
});
const queryParam = (name, description, extra = {}) => ({
  name, in: "query", required: false, description, schema: { type: "string", ...extra }
});
const paging = [
  { name: "page", in: "query", description: "Nomor halaman (mulai dari 1)", schema: { type: "integer", minimum: 1, default: 1 } },
  { name: "limit", in: "query", description: "Jumlah data per halaman (bawaan 20, maksimum 50)", schema: { type: "integer", minimum: 1, maximum: 50, default: 20 } }
];
const bearer = [{ bearerAuth: [] }];

function op({ tag, summary, description, publik = false, params = [], body, status = 200, okSchema, okDesc = "Berhasil", errors = [] }) {
  const responses = {
    [status]: { description: okDesc, content: okSchema ? json(okSchema) : json(envelope({ nullable: true, type: "object" })) }
  };
  const semua = new Set(errors);
  if (!publik) semua.add(401);
  for (const kode of semua) {
    responses[kode] = resp({ 400: "BadRequest", 401: "Unauthorized", 403: "Forbidden", 404: "NotFound", 409: "Conflict", 503: "Unavailable" }[kode]);
  }
  const o = { tags: [tag], summary, description, security: publik ? [] : bearer, parameters: params, responses };
  if (body) o.requestBody = { required: true, content: json(body) };
  return o;
}

const spec = {
  openapi: "3.0.3",
  info: {
    title: "TurnamenKu API",
    version: "1.0.0",
    description:
      "REST API manajemen turnamen liga dan klasemen otomatis.\n\n" +
      "**Cara mencoba di Swagger UI**\n" +
      "1. Daftar lewat `POST /auth/register` (Panitia memerlukan `kode_panitia`).\n" +
      "2. Masuk lewat `POST /auth/login`, salin nilai `access_token`.\n" +
      "3. Klik **Authorize**, tempel token saja (tanpa awalan `Bearer `), lalu **Authorize**.\n" +
      "4. Access token berlaku 15 menit. Bila kedaluwarsa, panggil `POST /auth/refresh` dengan `refresh_token`.\n\n" +
      "**Peran**: *Panitia* dapat membuat turnamen dan mengelola turnamen miliknya sendiri. *Peserta* hanya dapat membaca dan mencari data."
  },
  servers: [{ url: "/api", description: "Server aktif (localhost atau Vercel)" }],
  tags: [
    { name: "Autentikasi", description: "Register, login, refresh token, logout" },
    { name: "Turnamen", description: "CRUDS turnamen" },
    { name: "Tim", description: "CRUDS tim dalam turnamen" },
    { name: "Pemain", description: "CRUDS pemain dalam tim" },
    { name: "Pertandingan", description: "CRUDS pertandingan dan input skor" },
    { name: "Klasemen", description: "Klasemen yang dihitung otomatis" },
    { name: "Pengumuman", description: "CRUDS pengumuman turnamen" }
  ],
  paths: {},
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    responses: {
      BadRequest: { description: "400 - Validasi gagal atau parameter tidak valid", content: json(ref("ErrorResponse")) },
      Unauthorized: { description: "401 - Token tidak ada, tidak valid, atau kedaluwarsa", content: json(ref("ErrorResponse")) },
      Forbidden: { description: "403 - Anda tidak memiliki akses (bukan Panitia atau bukan pemilik turnamen)", content: json(ref("ErrorResponse")) },
      NotFound: { description: "404 - Data tidak ditemukan", content: json(ref("ErrorResponse")) },
      Conflict: { description: "409 - Konflik data (duplikat atau masih berhubungan)", content: json(ref("ErrorResponse")) },
      Unavailable: { description: "503 - Database tidak dapat diakses", content: json(ref("ErrorResponse")) }
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string", example: "Validasi gagal" },
          errors: {
            type: "array",
            items: { type: "object", properties: { field: { type: "string", example: "nama" }, message: { type: "string", example: "nama wajib diisi" } } }
          }
        }
      },
      Pagination: {
        type: "object",
        properties: {
          page: { type: "integer", example: 1 }, limit: { type: "integer", example: 20 },
          total: { type: "integer", example: 3 }, total_pages: { type: "integer", example: 1 }
        }
      },
      User: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 }, nama: { type: "string", example: "Jovan Razan" },
          email: { type: "string", format: "email", example: "panitia@example.com" },
          peran: { type: "string", enum: ["panitia", "peserta"], example: "panitia" }
        }
      },
      RegisterRequest: {
        type: "object",
        required: ["nama", "email", "password", "konfirmasi_password", "peran"],
        properties: {
          nama: { type: "string", maxLength: 100, example: "Jovan Razan" },
          email: { type: "string", format: "email", example: "jovan@example.com" },
          password: { type: "string", format: "password", minLength: 8, example: "Password123" },
          konfirmasi_password: { type: "string", format: "password", example: "Password123" },
          peran: { type: "string", enum: ["panitia", "peserta"], example: "peserta" },
          kode_panitia: { type: "string", description: "Wajib bila peran = panitia (nilai dari PANITIA_CODE di server)" }
        }
      },
      LoginRequest: {
        type: "object", required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email", example: "panitia@example.com" },
          password: { type: "string", format: "password", example: "Password123" }
        }
      },
      RefreshRequest: {
        type: "object", required: ["refresh_token"],
        properties: { refresh_token: { type: "string", description: "Nilai refresh_token dari login atau refresh sebelumnya" } }
      },
      TokenData: {
        type: "object",
        properties: {
          access_token: { type: "string", description: "JWT, berlaku 15 menit" },
          refresh_token: { type: "string", description: "Berlaku 7 hari, hanya sekali pakai (diputar setiap refresh)" },
          token_type: { type: "string", example: "Bearer" },
          user: ref("User")
        }
      },
      Turnamen: {
        type: "object",
        properties: {
          id: { type: "integer", example: 1 }, panitia_id: { type: "integer", example: 1 },
          nama: { type: "string", example: "Liga Futsal UMY 2026" }, cabang: { type: "string", example: "Futsal" },
          lokasi: { type: "string", example: "GOR UMY, Bantul" },
          tanggal_mulai: { type: "string", format: "date", example: "2026-12-10" },
          tanggal_selesai: { type: "string", format: "date", example: "2026-12-20" },
          deskripsi: { type: "string", nullable: true, example: "Liga antarfakultas." },
          status: { type: "string", enum: ["akan_datang", "berlangsung", "selesai"] },
          panitia: { type: "object", properties: { id: { type: "integer" }, nama: { type: "string" } } },
          jumlah_tim: { type: "integer", description: "Hanya pada detail turnamen" },
          jumlah_pertandingan: { type: "integer", description: "Hanya pada detail turnamen" }
        }
      },
      TurnamenInput: {
        type: "object", required: ["nama", "cabang", "lokasi", "tanggal_mulai", "tanggal_selesai"],
        properties: {
          nama: { type: "string", maxLength: 100, example: "Liga Futsal UMY 2026" },
          cabang: { type: "string", maxLength: 50, example: "Futsal" },
          lokasi: { type: "string", maxLength: 150, example: "GOR UMY, Bantul" },
          tanggal_mulai: { type: "string", format: "date", example: "2026-12-10" },
          tanggal_selesai: { type: "string", format: "date", description: "Tidak boleh sebelum tanggal_mulai", example: "2026-12-20" },
          deskripsi: { type: "string", example: "Liga antarfakultas." },
          status: { type: "string", enum: ["akan_datang", "berlangsung", "selesai"], default: "akan_datang" }
        }
      },
      Tim: {
        type: "object",
        properties: {
          id: { type: "integer" }, turnamen_id: { type: "integer" }, nama: { type: "string", example: "FT United" },
          singkatan: { type: "string", example: "FTU" }, asal_instansi: { type: "string", example: "Fakultas Teknik UMY" },
          nama_manajer: { type: "string", example: "Rizky Pratama" }, kontak: { type: "string", nullable: true, example: "081234567890" },
          jumlah_pemain: { type: "integer", description: "Hanya pada daftar tim" },
          pemain: { type: "array", items: ref("Pemain"), description: "Hanya pada detail tim" }
        }
      },
      TimInput: {
        type: "object", required: ["nama", "singkatan", "asal_instansi", "nama_manajer"],
        properties: {
          nama: { type: "string", maxLength: 60, description: "Unik dalam satu turnamen", example: "FT United" },
          singkatan: { type: "string", minLength: 2, maxLength: 5, example: "FTU" },
          asal_instansi: { type: "string", maxLength: 100, example: "Fakultas Teknik UMY" },
          nama_manajer: { type: "string", maxLength: 100, example: "Rizky Pratama" },
          kontak: { type: "string", maxLength: 20, example: "081234567890" }
        }
      },
      Pemain: {
        type: "object",
        properties: {
          id: { type: "integer" }, tim_id: { type: "integer" }, nama: { type: "string", example: "Andi Saputra" },
          nomor_punggung: { type: "integer", example: 10 }, posisi: { type: "string", nullable: true, example: "Pivot" },
          aktif: { type: "boolean", example: true }
        }
      },
      PemainInput: {
        type: "object", required: ["nama", "nomor_punggung"],
        properties: {
          nama: { type: "string", maxLength: 80, example: "Andi Saputra" },
          nomor_punggung: { type: "integer", minimum: 0, maximum: 999, description: "Unik dalam satu tim", example: 10 },
          posisi: { type: "string", maxLength: 50, example: "Pivot" },
          aktif: { type: "boolean", default: true }
        }
      },
      TimRingkas: {
        type: "object", properties: { id: { type: "integer" }, nama: { type: "string" }, singkatan: { type: "string" } }
      },
      Pertandingan: {
        type: "object",
        properties: {
          id: { type: "integer" }, turnamen_id: { type: "integer" }, tim_a_id: { type: "integer" }, tim_b_id: { type: "integer" },
          jadwal: { type: "string", format: "date-time", description: "UTC; ditampilkan dalam WIB oleh aplikasi", example: "2026-12-10T08:00:00.000Z" },
          lokasi: { type: "string", nullable: true, example: "Lapangan A" }, putaran: { type: "integer", example: 1 },
          skor_a: { type: "integer", nullable: true, example: 3 }, skor_b: { type: "integer", nullable: true, example: 2 },
          status: { type: "string", enum: ["terjadwal", "selesai", "ditunda"] },
          tim_a: ref("TimRingkas"), tim_b: ref("TimRingkas")
        }
      },
      PertandinganInput: {
        type: "object", required: ["tim_a_id", "tim_b_id", "jadwal"],
        properties: {
          tim_a_id: { type: "integer", example: 1 }, tim_b_id: { type: "integer", description: "Harus beda dari tim_a_id dan satu turnamen", example: 2 },
          jadwal: { type: "string", format: "date-time", example: "2026-12-10T15:00:00+07:00" },
          lokasi: { type: "string", maxLength: 150, example: "Lapangan A" },
          putaran: { type: "integer", minimum: 1, default: 1 },
          status: { type: "string", enum: ["terjadwal", "selesai", "ditunda"], default: "terjadwal" },
          skor_a: { type: "integer", minimum: 0, nullable: true, description: "Wajib bila status selesai; harus kosong bila tidak" },
          skor_b: { type: "integer", minimum: 0, nullable: true, description: "Wajib bila status selesai; harus kosong bila tidak" }
        }
      },
      PertandinganUpdate: {
        type: "object",
        description: "Semua field opsional; field yang tidak dikirim tetap memakai nilai lama.",
        properties: {
          tim_a_id: { type: "integer" }, tim_b_id: { type: "integer" },
          jadwal: { type: "string", format: "date-time" }, lokasi: { type: "string" }, putaran: { type: "integer", minimum: 1 },
          status: { type: "string", enum: ["terjadwal", "selesai", "ditunda"], example: "selesai" },
          skor_a: { type: "integer", minimum: 0, nullable: true, example: 3 },
          skor_b: { type: "integer", minimum: 0, nullable: true, example: 2 }
        }
      },
      KlasemenRow: {
        type: "object",
        properties: {
          peringkat: { type: "integer", example: 1 }, tim_id: { type: "integer" }, nama: { type: "string" }, singkatan: { type: "string" },
          main: { type: "integer" }, menang: { type: "integer" }, seri: { type: "integer" }, kalah: { type: "integer" },
          gol_memasukkan: { type: "integer" }, gol_kemasukan: { type: "integer" }, selisih_gol: { type: "integer" },
          poin: { type: "integer", description: "Menang 3, seri 1, kalah 0" }
        }
      },
      Pengumuman: {
        type: "object",
        properties: {
          id: { type: "integer" }, turnamen_id: { type: "integer" }, penulis_id: { type: "integer" },
          judul: { type: "string", example: "Jadwal Pekan 1" }, isi: { type: "string", example: "Pertandingan dimulai pukul 15.00 WIB." },
          dibuat_pada: { type: "string", format: "date-time" },
          penulis: { type: "object", properties: { id: { type: "integer" }, nama: { type: "string" } } }
        }
      },
      PengumumanInput: {
        type: "object", required: ["judul", "isi"],
        properties: {
          judul: { type: "string", maxLength: 100, example: "Jadwal Pekan 1" },
          isi: { type: "string", maxLength: 1000, example: "Pertandingan dimulai pukul 15.00 WIB." }
        }
      }
    }
  }
};

const P = spec.paths;
const tId = idParam("ID turnamen");

// ---------- Autentikasi ----------
P["/auth/register"] = { post: op({ tag: "Autentikasi", summary: "Mendaftarkan akun", publik: true, status: 201, body: ref("RegisterRequest"),
  description: "Peran `panitia` mensyaratkan `kode_panitia` yang benar. Password disimpan sebagai hash bcrypt.",
  okSchema: envelope(ref("User")), okDesc: "Akun dibuat", errors: [400, 403, 409] }) };
P["/auth/login"] = { post: op({ tag: "Autentikasi", summary: "Login dan menerbitkan token", publik: true, body: ref("LoginRequest"),
  description: "Mengembalikan access token (15 menit), refresh token (7 hari), dan data pengguna.",
  okSchema: envelope(ref("TokenData")), errors: [400, 401] }) };
P["/auth/refresh"] = { post: op({ tag: "Autentikasi", summary: "Menerbitkan token baru dari refresh token", publik: true, body: ref("RefreshRequest"),
  description: "Refresh token lama dicabut dan diganti yang baru (rotasi). Memakai token yang sudah dicabut menghasilkan 401.",
  okSchema: envelope(ref("TokenData")), errors: [400, 401] }) };
P["/auth/logout"] = { post: op({ tag: "Autentikasi", summary: "Logout dan mencabut refresh token", body: ref("RefreshRequest"),
  description: "Butuh access token dan refresh token yang akan dicabut.", errors: [400] }) };

// ---------- Turnamen ----------
P["/turnamen"] = {
  get: op({ tag: "Turnamen", summary: "Daftar dan pencarian turnamen", okSchema: listOf("Turnamen"), errors: [400],
    description: "Pencarian `q` memeriksa nama, cabang, dan lokasi. Dapat difilter dengan `status`.",
    params: [queryParam("q", "Kata kunci (nama, cabang, lokasi)", { example: "futsal" }),
      queryParam("status", "Filter status", { enum: ["akan_datang", "berlangsung", "selesai"] }), ...paging] }),
  post: op({ tag: "Turnamen", summary: "Membuat turnamen (Panitia)", status: 201, body: ref("TurnamenInput"),
    okSchema: envelope(ref("Turnamen")), okDesc: "Turnamen dibuat", errors: [400, 403] })
};
P["/turnamen/{id}"] = {
  get: op({ tag: "Turnamen", summary: "Detail turnamen", params: [tId], okSchema: envelope(ref("Turnamen")), errors: [400, 404] }),
  put: op({ tag: "Turnamen", summary: "Mengubah turnamen (Panitia pemilik)", params: [tId], body: ref("TurnamenInput"),
    description: "Field yang tidak dikirim tetap memakai nilai lama.", okSchema: envelope(ref("Turnamen")), errors: [400, 403, 404] }),
  delete: op({ tag: "Turnamen", summary: "Menghapus turnamen (Panitia pemilik)", params: [tId],
    description: "Tim, pemain, pertandingan, dan pengumuman di dalamnya ikut terhapus.", errors: [400, 403, 404] })
};

// ---------- Tim ----------
P["/turnamen/{id}/tim"] = {
  get: op({ tag: "Tim", summary: "Daftar dan pencarian tim", params: [tId, queryParam("q", "Kata kunci (nama, singkatan, asal instansi)"), ...paging],
    okSchema: listOf("Tim"), errors: [400, 404] }),
  post: op({ tag: "Tim", summary: "Menambah tim (Panitia pemilik)", params: [tId], status: 201, body: ref("TimInput"),
    okSchema: envelope(ref("Tim")), okDesc: "Tim ditambahkan", errors: [400, 403, 404, 409] })
};
const timId = idParam("ID tim");
P["/tim/{id}"] = {
  get: op({ tag: "Tim", summary: "Detail tim beserta pemain", params: [timId], okSchema: envelope(ref("Tim")), errors: [400, 404] }),
  put: op({ tag: "Tim", summary: "Mengubah tim (Panitia pemilik)", params: [timId], body: ref("TimInput"),
    okSchema: envelope(ref("Tim")), errors: [400, 403, 404, 409] }),
  delete: op({ tag: "Tim", summary: "Menghapus tim (Panitia pemilik)", params: [timId],
    description: "Ditolak dengan 409 bila tim sudah memiliki pertandingan. Pemain ikut terhapus.", errors: [400, 403, 404, 409] })
};

// ---------- Pemain ----------
P["/tim/{id}/pemain"] = {
  get: op({ tag: "Pemain", summary: "Daftar dan pencarian pemain", params: [timId, queryParam("q", "Kata kunci (nama, nomor punggung, posisi)"), ...paging],
    description: "Diurutkan menurut nomor punggung.", okSchema: listOf("Pemain"), errors: [400, 404] }),
  post: op({ tag: "Pemain", summary: "Menambah pemain (Panitia pemilik)", params: [timId], status: 201, body: ref("PemainInput"),
    okSchema: envelope(ref("Pemain")), okDesc: "Pemain ditambahkan", errors: [400, 403, 404, 409] })
};
const pemainId = idParam("ID pemain");
P["/pemain/{id}"] = {
  put: op({ tag: "Pemain", summary: "Mengubah pemain (Panitia pemilik)", params: [pemainId], body: ref("PemainInput"),
    okSchema: envelope(ref("Pemain")), errors: [400, 403, 404, 409] }),
  delete: op({ tag: "Pemain", summary: "Menghapus pemain (Panitia pemilik)", params: [pemainId], errors: [400, 403, 404] })
};

// ---------- Pertandingan ----------
P["/turnamen/{id}/pertandingan"] = {
  get: op({ tag: "Pertandingan", summary: "Daftar dan pencarian pertandingan",
    params: [tId, queryParam("q", "Nama tim"), queryParam("status", "Filter status", { enum: ["terjadwal", "selesai", "ditunda"] }), ...paging],
    description: "Diurutkan menurut jadwal.", okSchema: listOf("Pertandingan"), errors: [400, 404] }),
  post: op({ tag: "Pertandingan", summary: "Menjadwalkan pertandingan (Panitia pemilik)", params: [tId], status: 201, body: ref("PertandinganInput"),
    okSchema: envelope(ref("Pertandingan")), okDesc: "Pertandingan dibuat", errors: [400, 403, 404] })
};
const ptdId = idParam("ID pertandingan");
P["/pertandingan/{id}"] = {
  get: op({ tag: "Pertandingan", summary: "Detail pertandingan", params: [ptdId], okSchema: envelope(ref("Pertandingan")), errors: [400, 404] }),
  put: op({ tag: "Pertandingan", summary: "Mengubah pertandingan dan skor (Panitia pemilik)", params: [ptdId], body: ref("PertandinganUpdate"),
    description: "Untuk mengisi atau mengoreksi skor, kirim `status: selesai` bersama `skor_a` dan `skor_b`. Klasemen otomatis ikut berubah.",
    okSchema: envelope(ref("Pertandingan")), errors: [400, 403, 404] }),
  delete: op({ tag: "Pertandingan", summary: "Menghapus pertandingan (Panitia pemilik)", params: [ptdId], errors: [400, 403, 404] })
};

// ---------- Klasemen ----------
P["/turnamen/{id}/klasemen"] = { get: op({ tag: "Klasemen", summary: "Klasemen hasil perhitungan", params: [tId],
  description: "Dihitung setiap diminta dari pertandingan berstatus selesai. Urutan: poin, selisih gol, gol memasukkan, nama tim.",
  okSchema: envelope({ type: "array", items: ref("KlasemenRow") }), errors: [400, 404] }) };

// ---------- Pengumuman ----------
P["/turnamen/{id}/pengumuman"] = {
  get: op({ tag: "Pengumuman", summary: "Daftar dan pencarian pengumuman", params: [tId, queryParam("q", "Kata kunci (judul, isi)"), ...paging],
    description: "Yang terbaru tampil lebih dulu.", okSchema: listOf("Pengumuman"), errors: [400, 404] }),
  post: op({ tag: "Pengumuman", summary: "Membuat pengumuman (Panitia pemilik)", params: [tId], status: 201, body: ref("PengumumanInput"),
    okSchema: envelope(ref("Pengumuman")), okDesc: "Pengumuman dibuat", errors: [400, 403, 404] })
};
const pgmId = idParam("ID pengumuman");
P["/pengumuman/{id}"] = {
  put: op({ tag: "Pengumuman", summary: "Mengubah pengumuman (Panitia pemilik)", params: [pgmId], body: ref("PengumumanInput"),
    okSchema: envelope(ref("Pengumuman")), errors: [400, 403, 404] }),
  delete: op({ tag: "Pengumuman", summary: "Menghapus pengumuman (Panitia pemilik)", params: [pgmId], errors: [400, 403, 404] })
};

module.exports = spec;
