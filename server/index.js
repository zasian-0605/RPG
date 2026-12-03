import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const port = Number(process.env.PORT) || 10000;
const host = "0.0.0.0";
const distDir = fileURLToPath(new URL("../dist/", import.meta.url));

app.disable("x-powered-by");
app.get("/health", (_request, response) => {
  response.status(200).json({
    status: "ok",
    service: "rpg",
    version: "0.1.0"
  });
});

app.use(express.static(distDir, {
  etag: true,
  maxAge: process.env.NODE_ENV === "production" ? "1h" : 0
}));

app.get("*", (request, response, next) => {
  if (request.method !== "GET" || request.path.startsWith("/api/")) {
    return next();
  }
  return response.sendFile(path.join(distDir, "index.html"));
});

app.listen(port, host, () => {
  console.log(`RPG server listening on http://${host}:${port}`);
});
