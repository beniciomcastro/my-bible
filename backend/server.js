import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import generatedRoutes from "./routes/generated.js";

dotenv.config();

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.resolve(__dirname, "../frontend");

app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/api/status", (req, res) => {
  res.json({
    status: "online",
    project: "My Bible",
    version: "render-single-container-1.0",
  });
});

app.get("/api/test", (req, res) => {
  res.json({
    ok: true,
    message: "Backend conectado. O site usa traduções geradas em JSON local.",
  });
});

app.use("/api/generated", generatedRoutes);

// In production, the Node.js backend also serves the existing frontend.
if (fs.existsSync(frontendDir)) {
  app.use(express.static(frontendDir));

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(frontendDir, "index.html"));
  });
}

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`My Bible running on port ${PORT}`);
});
