import { defineConfig, loadEnv } from "vite";
import handler from "./api/assistant.js";

function install(server) {
  server.middlewares.use("/api/assistant", async (req, res) => {
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (value) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(value));
    };
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 80000) return res.status(413).end();
        chunks.push(chunk);
      }
      if (size) req.body = JSON.parse(Buffer.concat(chunks).toString());
      await handler(req, res);
    } catch {
      res.status(400).end();
    }
  });
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "GEMINI_");
  for (const key of ["GEMINI_API_KEY", "GEMINI_MODEL"])
    if (env[key]) process.env[key] = env[key];
  return {
    plugins: [
      {
        name: "deployment-revision",
        apply: "build",
        transformIndexHtml() {
          const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.COMMIT_REF;
          if (!/^[a-f0-9]{40}$/i.test(revision ?? "")) return;
          return [{ tag: "meta", attrs: { name: "app-revision", content: revision } }];
        },
      },
      {
        name: "assistant-local",
        configureServer: install,
        configurePreviewServer: install,
      },
    ],
  };
});
