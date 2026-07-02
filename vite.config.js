import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

function localBackupPlugin() {
  return {
    name: "sgr-local-backup",
    configureServer(server) {
      server.middlewares.use("/api/backup", (request, response, next) => {
        const backupPath = resolve(process.cwd(), "..", "Respaldo.json");

        if (request.method === "GET") {
          readFile(backupPath, "utf8")
            .then((contents) => {
              const backup = JSON.parse(contents.replace(/^\uFEFF/, ""));
              if (!backup || !Array.isArray(backup.projects)) throw new Error("Invalid backup file");
              response.statusCode = 200;
              response.setHeader("Content-Type", "application/json; charset=utf-8");
              response.end(JSON.stringify(backup));
            })
            .catch((error) => {
              response.statusCode = error.code === "ENOENT" ? 404 : 500;
              response.setHeader("Content-Type", "application/json");
              response.end(JSON.stringify({ error: "No se pudo cargar Respaldo.json." }));
            });
          return;
        }

        if (request.method !== "POST") return next();

        let body = "";
        request.setEncoding("utf8");
        request.on("data", (chunk) => {
          body += chunk;
          if (body.length > 10_000_000) request.destroy();
        });
        request.on("end", async () => {
          try {
            const state = JSON.parse(body);
            if (!state || !Array.isArray(state.projects)) throw new Error("Invalid backup payload");

            const payload = {
              ...state,
              activeTimers: [],
              exportedAt: new Date().toISOString(),
            };
            delete payload.activeTimer;
            delete payload.reportProfile;

            const previousBackupPath = resolve(process.cwd(), "..", "Respaldo-anterior.json");
            try {
              await copyFile(backupPath, previousBackupPath);
            } catch (error) {
              if (error.code !== "ENOENT") throw error;
            }
            await writeFile(backupPath, JSON.stringify(payload, null, 2), "utf8");
            response.statusCode = 200;
            response.setHeader("Content-Type", "application/json");
            response.end(JSON.stringify({ saved: true, fileName: "Respaldo.json", savedAt: payload.exportedAt }));
          } catch (error) {
            response.statusCode = 400;
            response.end(JSON.stringify({ saved: false, error: error.message }));
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localBackupPlugin()],
  server: {
    port: Number(process.env.PORT) || 5173,
  },
});
