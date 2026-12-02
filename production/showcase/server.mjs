import http from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { viewerHandler } from "../../scripts/serve.mjs";
import { allTextureNames } from "../../src/avorion/lib/textures/shadingMap.js";

export async function startViewer(config) {
  const root = resolve("../..");
  const textureDir = process.env.AVORION_TEXTURE_DIR || config.textures;
  const known = new Set(allTextureNames());
  const names = (await readdir(textureDir))
    .filter((name) =>
      known.has(name.toLowerCase().replace(/\.(png|bmp|webp|jpe?g)$/, "")),
    )
    .sort();
  if (!names.length)
    throw Error("No supported block textures in " + textureDir);
  const viewer = viewerHandler(root);
  const server = http.createServer(async (req, res) => {
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      if (path === "/capture-stage.js") {
        res.setHeader("Content-Type", "application/javascript");
        return res.end(await readFile("stage.js"));
      }
      if (path.startsWith("/capture-textures/")) {
        const name = decodeURIComponent(
          path.slice("/capture-textures/".length),
        );
        if (!names.includes(name)) {
          res.writeHead(404);
          return res.end();
        }
        return res.end(await readFile(resolve(textureDir, basename(name))));
      }
      if (req.headers.origin === "http://127.0.0.1:" + server.address().port)
        req.headers.origin = "http://127.0.0.1:5173";
      req.headers.host = "127.0.0.1:5173";
      viewer(req, res);
    } catch (error) {
      res.writeHead(500);
      res.end(error.message);
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: "http://127.0.0.1:" + server.address().port,
    names,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
