import { readFile, readdir } from "node:fs/promises";
import type { FastifyInstance } from "fastify";
export async function serveWeb(app: FastifyInstance) {
  const dist = new URL("../../dist/", import.meta.url);
  const types: Record<string, string> = {
    js: "text/javascript",
    css: "text/css",
    woff2: "font/woff2",
    svg: "image/svg+xml",
  };
  try {
    const html = await readFile(new URL("index.html", dist), "utf8");
    for (const name of [
      "logo.svg",
      ...(await readdir(new URL("assets/", dist))).map((a) => "assets/" + a),
    ]) {
      const mime = types[name.split(".").pop()!];
      if (mime)
        app.get("/" + name, async (req, res) =>
          res.type(mime).send(await readFile(new URL(name, dist))),
        );
    }
    app.get("/", async (req, res) =>
      res
        .type("text/html")
        .send(
          html.replace(
            "<head>",
            '<head><meta name="vm-live" content="1"><script src="/socket.io/socket.io.js"></script>',
          ),
        ),
    );
  } catch (e: any) {
    if (e.code !== "ENOENT") throw e;
    console.warn("API only. Build the frontend to serve it.");
  }
}
