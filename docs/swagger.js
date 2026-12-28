const express = require("express");
const spec = require("./openapi");

const router = express.Router();
const path = require("path");

// File Swagger UI (swagger-ui-dist 5.36.0) disimpan di public/swagger agar dimuat dari domain yang sama.
const swaggerAssets = "/swagger";

// Dokumen OpenAPI dapat dibaca oleh Swagger UI, Postman, atau client lain.
router.get("/openapi.json", (req, res) => {
  res.json(spec);
});

router.use("/swagger", express.static(path.join(__dirname, "..", "public", "swagger")));

router.get("/api-docs", (req, res) => {
  res.type("html").send(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>TurnamenKu API - Swagger UI</title>
  <link rel="icon" type="image/png" href="${swaggerAssets}/favicon-32x32.png">
  <link rel="stylesheet" href="${swaggerAssets}/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${swaggerAssets}/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function () {
      SwaggerUIBundle({
        url: "/openapi.json",
        dom_id: "#swagger-ui",
        deepLinking: true,
        persistAuthorization: false,
        validatorUrl: null
      });
    };
  </script>
</body>
</html>`);
});

module.exports = router;
