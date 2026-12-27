// Validator ringan untuk body request (REQ-SEC-5: validasi di sisi server)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function createValidator(body) {
  const src = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const errors = [];
  const values = {};

  const add = (field, message) => errors.push({ field, message });
  const isEmpty = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");

  const api = {
    errors,
    values,

    string(field, { required = false, min = 0, max = 255, label = field } = {}) {
      const raw = src[field];
      if (isEmpty(raw)) {
        if (required) add(field, `${label} wajib diisi`);
        else values[field] = null;
        return api;
      }
      if (typeof raw !== "string") {
        add(field, `${label} harus berupa teks`);
        return api;
      }
      const v = raw.trim();
      if (v.length < min) add(field, `${label} minimal ${min} karakter`);
      else if (v.length > max) add(field, `${label} maksimal ${max} karakter`);
      else values[field] = v;
      return api;
    },

    email(field, { label = field } = {}) {
      const raw = src[field];
      if (isEmpty(raw)) return add(field, `${label} wajib diisi`), api;
      const v = String(raw).trim().toLowerCase();
      if (!EMAIL_RE.test(v) || v.length > 150) add(field, `${label} tidak valid`);
      else values[field] = v;
      return api;
    },

    int(field, { required = false, min = -Infinity, max = Infinity, label = field, fallback } = {}) {
      const raw = src[field];
      if (isEmpty(raw)) {
        if (required) add(field, `${label} wajib diisi`);
        else values[field] = fallback === undefined ? null : fallback;
        return api;
      }
      const n = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isInteger(n)) add(field, `${label} harus berupa bilangan bulat`);
      else if (n < min || n > max) add(field, `${label} harus antara ${min} dan ${max}`);
      else values[field] = n;
      return api;
    },

    bool(field, { fallback = true, label = field } = {}) {
      const raw = src[field];
      if (isEmpty(raw)) values[field] = fallback;
      else if (typeof raw === "boolean") values[field] = raw;
      else if (raw === "true" || raw === 1 || raw === "1") values[field] = true;
      else if (raw === "false" || raw === 0 || raw === "0") values[field] = false;
      else add(field, `${label} harus true atau false`);
      return api;
    },

    enum(field, allowed, { required = false, fallback, label = field } = {}) {
      const raw = src[field];
      if (isEmpty(raw)) {
        if (required) add(field, `${label} wajib diisi`);
        else values[field] = fallback;
        return api;
      }
      if (!allowed.includes(raw)) add(field, `${label} harus salah satu dari: ${allowed.join(", ")}`);
      else values[field] = raw;
      return api;
    },

    // Format YYYY-MM-DD
    date(field, { required = false, label = field } = {}) {
      const raw = src[field];
      if (isEmpty(raw)) {
        if (required) add(field, `${label} wajib diisi`);
        else values[field] = null;
        return api;
      }
      const s = String(raw).trim();
      const d = new Date(`${s}T00:00:00Z`);
      if (!DATE_RE.test(s) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
        add(field, `${label} harus berformat YYYY-MM-DD`);
      } else values[field] = s;
      return api;
    },

    // Format ISO 8601, contoh 2026-12-10T15:00:00+07:00
    datetime(field, { required = false, label = field } = {}) {
      const raw = src[field];
      if (isEmpty(raw)) {
        if (required) add(field, `${label} wajib diisi`);
        else values[field] = null;
        return api;
      }
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) add(field, `${label} harus berformat tanggal dan jam ISO 8601`);
      else values[field] = d;
      return api;
    },

    // Mengambil nilai yang sudah ada pada body tanpa validasi (mis. konfirmasi password)
    raw(field) {
      return src[field];
    },

    fail(field, message) {
      add(field, message);
      return api;
    },

    get valid() {
      return errors.length === 0;
    }
  };

  return api;
}

module.exports = { createValidator };
