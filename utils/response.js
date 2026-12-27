// Format respons seragam: { success, message, data } (Bab 4.4 SRS)

function ok(res, message, data = null, status = 200, extra = {}) {
  return res.status(status).json({ success: true, message, data, ...extra });
}

function created(res, message, data = null) {
  return ok(res, message, data, 201);
}

module.exports = { ok, created };
