import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { conveneCouncil } from "./api/council.js";

function localCouncilApi() {
  const middleware = async (req, res) => {
    if (req.method !== "POST") {
      res.statusCode = 405;
      res.setHeader("Allow", "POST");
      res.end(JSON.stringify({ error: "Use POST to convene the council." }));
      return;
    }

    try {
      let rawBody = "";
      for await (const chunk of req) rawBody += chunk;
      const body = JSON.parse(rawBody);
      const result = await conveneCouncil(body.motion, body.names);
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(result));
    } catch (error) {
      const isInputError =
        error instanceof SyntaxError ||
        (typeof error.status === "number" && error.status < 500);
      res.statusCode = typeof error.status === "number" ? error.status : isInputError ? 400 : 502;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          error:
            error instanceof SyntaxError
              ? "Request body must be valid JSON."
              : error.message ||
                "The council service encountered an unexpected error. Please try again.",
        }),
      );
    }
  };

  return {
    name: "local-council-api",
    configureServer(server) {
      server.middlewares.use("/api/council", middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api/council", middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  if (!process.env.GEMINI_API_KEY && env.GEMINI_API_KEY) {
    process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  }
  if (!process.env.GEMINI_MODEL && env.GEMINI_MODEL) {
    process.env.GEMINI_MODEL = env.GEMINI_MODEL;
  }

  return {
    base: process.env.GITHUB_PAGES === "true" ? "/JSReact/AIProject/" : "/",
    plugins: [react(), localCouncilApi()],
  };
});
