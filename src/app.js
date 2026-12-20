const express = require("express");
const errorHandler = require("./middleware/errorHandler");
const responseHandler = require("./utils/responseHandler");

const app = express();

app.use(express.json());

app.use((req, res) => {
  responseHandler(res, 404, `Route not found: ${req.method} ${req.path}`);
});

app.use(errorHandler);

module.exports = app;
