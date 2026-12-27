// Error yang membawa status HTTP; ditangkap oleh middleware/errorHandler.js
class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

module.exports = ApiError;
